import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { collections } from '../db.js';
import { badRequest, notFound } from '../lib/errors.js';
import { idParam, objectIdString, oid } from '../lib/ids.js';
import { campusClock, toMinutes } from '../lib/time.js';
import { me, optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { emitTo } from '../realtime.js';
import { DAYS, type PeriodDoc, type UserDoc } from '../types.js';

export const facultyRouter = Router();

const MANUAL = ['Auto', 'Available', 'Busy', 'In Meeting', 'On Leave'] as const;

export type Availability = {
  status: 'Available' | 'In Class' | 'In Lab' | 'In Meeting' | 'Busy' | 'On Leave' | 'Unavailable' | 'Off Hours' | 'Hidden';
  detail?: string;
  period?: string | null;
  subject?: string;
  location?: string;
  until?: string;
};

function activePeriod(periods: PeriodDoc[], minutes: number) {
  return periods.find((p) => minutes >= toMinutes(p.start_time) && minutes < toMinutes(p.end_time)) ?? null;
}

/** Resolves where a faculty member is right now: manual override → timetable → personal block → free. */
export async function resolveAvailability(faculty: UserDoc, periods: PeriodDoc[], at = new Date()): Promise<Availability> {
  const clock = campusClock(at);
  if (faculty.manualStatus && faculty.manualStatus !== 'Auto') {
    return { status: faculty.manualStatus as Availability['status'], detail: 'Set by faculty' };
  }
  if (clock.day === 'Sun') return { status: 'Off Hours', detail: 'Sunday' };
  const first = periods[0];
  const last = periods[periods.length - 1];
  if (first && last && (clock.minutes < toMinutes(first.start_time) || clock.minutes >= toMinutes(last.end_time))) {
    return { status: 'Off Hours', detail: 'Outside college hours' };
  }

  const block = await collections.personalBlocks().findOne({ facultyId: faculty._id, day: clock.day, start: { $lte: clock.hhmm }, end: { $gt: clock.hhmm } });
  if (block) return { status: 'Unavailable', detail: block.reason || 'Personal block', until: block.end };

  const period = activePeriod(periods, clock.minutes);
  if (!period) return { status: 'Available', detail: 'Break time', period: null };

  const slot = await collections.slots().findOne({ facultyId: faculty._id, day: clock.day as (typeof DAYS)[number], period: period.period });
  if (slot) {
    const status = slot.type === 'meeting' ? 'In Meeting' : slot.type === 'lab' ? 'In Lab' : 'In Class';
    return { status, period: period.period, subject: slot.subject, location: slot.location, until: period.end_time };
  }
  return { status: 'Available', detail: 'Free period', period: period.period, until: period.end_time };
}

const facultyCard = (f: UserDoc) => ({
  _id: f._id,
  fullName: f.fullName,
  email: f.email,
  department: f.department ?? '',
  designation: f.designation ?? f.cadre ?? '',
  cabin: f.cabin ?? '',
  focusAreas: f.focusAreas ?? '',
  avatarUrl: f.avatarId ? `/api/files/${f.avatarId.toHexString()}` : null,
});

facultyRouter.get('/', optionalAuth, async (req, res) => {
  const periods = await collections.periods().find({}).sort({ start_time: 1 }).toArray();
  const faculty = await collections.users().find({ role: 'faculty' }, { projection: { password: 0 } }).sort({ fullName: 1 }).toArray();
  const viewer = req.user;
  const canSeeHidden = viewer && viewer.role !== 'student';
  const result = await Promise.all(
    faculty.map(async (f) => ({
      ...facultyCard(f),
      availability: f.showTimetable === false && !canSeeHidden ? ({ status: 'Hidden' } as Availability) : await resolveAvailability(f, periods),
    })),
  );
  res.json({ success: true, faculty: result, periods, clock: campusClock() });
});

facultyRouter.get('/periods', async (_req, res) => {
  res.json({ success: true, periods: await collections.periods().find({}).sort({ start_time: 1 }).toArray() });
});

facultyRouter.get('/:id/timetable', optionalAuth, validate(idParam, 'params'), async (req, res) => {
  const faculty = await collections.users().findOne({ _id: oid(req.params.id as string), role: 'faculty' }, { projection: { password: 0 } });
  if (!faculty) throw notFound('Faculty not found');
  const periods = await collections.periods().find({}).sort({ start_time: 1 }).toArray();
  const hidden = faculty.showTimetable === false && (!req.user || req.user.role === 'student') && !req.user?._id.equals(faculty._id);
  const slots = hidden ? [] : await collections.slots().find({ facultyId: faculty._id }).toArray();
  res.json({
    success: true,
    faculty: facultyCard(faculty),
    periods,
    slots,
    hidden,
    availability: hidden ? { status: 'Hidden' } : await resolveAvailability(faculty, periods),
  });
});

// ── Faculty self-service ─────────────────────────────────────────────────────
const facultyOnly = [requireAuth, requireRole(['faculty'])];

facultyRouter.put('/me/status', ...facultyOnly, validate(z.object({ status: z.enum(MANUAL) })), async (req, res) => {
  const user = me(req);
  await collections.users().updateOne({ _id: user._id }, { $set: { manualStatus: req.body.status, updatedAt: new Date() } });
  const periods = await collections.periods().find({}).sort({ start_time: 1 }).toArray();
  const availability = await resolveAvailability({ ...user, manualStatus: req.body.status }, periods);
  res.json({ success: true, availability });
});

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'must be HH:MM');
const blockSchema = z
  .object({ day: z.enum(DAYS), start: hhmm, end: hhmm, reason: z.string().trim().max(100).default('') })
  .refine((b) => b.end > b.start, { path: ['end'], message: 'must be after the start time' });

facultyRouter.get('/me/blocks', ...facultyOnly, async (req, res) => {
  res.json({ success: true, blocks: await collections.personalBlocks().find({ facultyId: me(req)._id }).toArray() });
});

facultyRouter.post('/me/blocks', ...facultyOnly, validate(blockSchema), async (req, res) => {
  const doc = { ...req.body, facultyId: me(req)._id, createdAt: new Date() };
  const { insertedId } = await collections.personalBlocks().insertOne(doc as never);
  res.status(201).json({ success: true, block: { ...doc, _id: insertedId } });
});

facultyRouter.delete('/me/blocks/:id', ...facultyOnly, validate(idParam, 'params'), async (req, res) => {
  await collections.personalBlocks().deleteOne({ _id: oid(req.params.id as string), facultyId: me(req)._id });
  res.json({ success: true });
});

// ── Appointments ─────────────────────────────────────────────────────────────
const requestSchema = z.object({
  facultyId: objectIdString,
  day: z.enum(DAYS),
  period: z.string().min(1).max(20),
  reason: z.string().trim().min(5).max(300),
});

facultyRouter.post('/appointments', requireAuth, requireRole(['student']), validate(requestSchema), async (req, res) => {
  const user = me(req);
  const facultyId = new ObjectId(req.body.facultyId as string);
  if (!(await collections.users().findOne({ _id: facultyId, role: 'faculty' }))) throw notFound('Faculty not found');
  const busy = await collections.slots().findOne({ facultyId, day: req.body.day, period: req.body.period });
  if (busy) throw badRequest('The faculty member has a class in that slot. Pick a free period.');
  const dup = await collections.appointments().findOne({ facultyId, studentId: user._id, day: req.body.day, period: req.body.period, status: 'pending' });
  if (dup) throw badRequest('You already requested this slot');
  const now = new Date();
  const doc = { ...req.body, facultyId, studentId: user._id, studentName: user.fullName, studentRoll: user.idNumber, status: 'pending' as const, requestedAt: now, updatedAt: now };
  const { insertedId } = await collections.appointments().insertOne(doc as never);
  emitTo(`user:${facultyId.toHexString()}`, 'appointment:new', { ...doc, _id: insertedId });
  res.status(201).json({ success: true, appointment: { ...doc, _id: insertedId } });
});

facultyRouter.get('/appointments/mine', requireAuth, async (req, res) => {
  const user = me(req);
  const filter = user.role === 'faculty' ? { facultyId: user._id } : { studentId: user._id };
  const appointments = await collections
    .appointments()
    .aggregate([
      { $match: filter },
      { $sort: { requestedAt: -1 } },
      { $limit: 100 },
      { $lookup: { from: 'users', localField: 'facultyId', foreignField: '_id', as: 'faculty', pipeline: [{ $project: { fullName: 1, cabin: 1 } }] } },
      { $set: { faculty: { $first: '$faculty' } } },
    ])
    .toArray();
  res.json({ success: true, appointments });
});

facultyRouter.patch('/appointments/:id', ...facultyOnly, validate(idParam, 'params'), validate(z.object({ status: z.enum(['accepted', 'declined']), facultyNote: z.string().trim().max(200).optional() })), async (req, res) => {
  const appt = await collections.appointments().findOneAndUpdate(
    { _id: oid(req.params.id as string), facultyId: me(req)._id },
    { $set: { ...req.body, updatedAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (!appt) throw notFound('Appointment not found');
  emitTo(`user:${appt.studentId.toHexString()}`, 'appointment:updated', appt);
  res.json({ success: true, appointment: appt });
});
