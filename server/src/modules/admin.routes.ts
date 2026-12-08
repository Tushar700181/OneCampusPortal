import { Router } from 'express';
import { z } from 'zod';
import { collections } from '../db.js';
import { badRequest, notFound } from '../lib/errors.js';
import { objectIdString, oid } from '../lib/ids.js';
import { toCsv } from '../lib/csv.js';
import { me, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { DAYS } from '../types.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole(['admin']));

adminRouter.get('/overview', async (req, res) => {
  const dept = me(req).department;
  const [students, faculty, vendors, openComplaints, pendingLeaves] = await Promise.all([
    collections.users().countDocuments({ role: 'student', status: { $ne: 'graduated' } }),
    collections.users().countDocuments({ role: 'faculty' }),
    collections.users().countDocuments({ role: 'cafe' }),
    collections.complaints().countDocuments({ status: { $in: ['Pending', 'In Progress'] }, ...(dept === 'Academic' ? {} : { assignedTo: dept as never }) }),
    collections.leaves().countDocuments({ status: 'Pending' }),
  ]);
  const bySemester = await collections
    .users()
    .aggregate<{ _id: { department: string; semester: number }; n: number }>([
      { $match: { role: 'student', status: { $ne: 'graduated' } } },
      { $group: { _id: { department: '$department', semester: '$semester' }, n: { $sum: 1 } } },
      { $sort: { '_id.department': 1, '_id.semester': 1 } },
    ])
    .toArray();
  res.json({
    success: true,
    counts: { students, faculty, vendors, openComplaints, pendingLeaves },
    bySemester: bySemester.map((b) => ({ department: b._id.department, semester: b._id.semester, students: b.n })),
  });
});

// ── Timetable editor (Academic office) ───────────────────────────────────────
const academic = requireRole(['admin'], ['Academic']);

adminRouter.get('/timetable/:facultyId', academic, validate(z.object({ facultyId: objectIdString }), 'params'), async (req, res) => {
  const facultyId = oid(req.params.facultyId as string);
  const [slots, periods] = await Promise.all([
    collections.slots().find({ facultyId }).toArray(),
    collections.periods().find({}).sort({ start_time: 1 }).toArray(),
  ]);
  res.json({ success: true, slots, periods });
});

const slotSchema = z.object({
  day: z.enum(DAYS),
  period: z.string().min(1).max(20),
  subject: z.string().trim().max(60).default(''),
  type: z.enum(['class', 'lab', 'meeting']).default('class'),
  location: z.string().trim().max(30).default(''),
});

const saveSchema = z.object({ facultyId: objectIdString, slots: z.array(slotSchema).max(80) });

/** Replaces a faculty member's whole week after checking room clashes with every other faculty member. */
adminRouter.put('/timetable', academic, validate(saveSchema), async (req, res) => {
  const facultyId = oid(req.body.facultyId);
  const faculty = await collections.users().findOne({ _id: facultyId, role: 'faculty' });
  if (!faculty) throw notFound('Faculty not found');
  const slots = req.body.slots as z.infer<typeof slotSchema>[];

  const keys = new Set<string>();
  for (const s of slots) {
    const k = `${s.day}_${s.period}`;
    if (keys.has(k)) throw badRequest(`Two entries for ${s.day} ${s.period}`);
    keys.add(k);
  }

  const withRoom = slots.filter((s) => s.location);
  if (withRoom.length) {
    const clash = await collections.slots().findOne({
      facultyId: { $ne: facultyId },
      $or: withRoom.map((s) => ({ day: s.day, period: s.period, location: s.location })),
    });
    if (clash) {
      const other = await collections.users().findOne({ _id: clash.facultyId }, { projection: { fullName: 1 } });
      throw badRequest(`Room ${clash.location} is already taken on ${clash.day} ${clash.period} by ${other?.fullName ?? 'another faculty member'}`);
    }
  }

  const now = new Date();
  await collections.slots().deleteMany({ facultyId });
  if (slots.length) await collections.slots().insertMany(slots.map((s) => ({ ...s, facultyId, updatedAt: now })) as never[]);
  res.json({ success: true, message: `Saved ${slots.length} slots for ${faculty.fullName}` });
});

// ── Semester promotion ───────────────────────────────────────────────────────
const promoteSchema = z.object({ department: z.string().trim().min(2), semester: z.coerce.number().int().min(1).max(8), confirm: z.literal(true) });

adminRouter.post('/promote', academic, validate(promoteSchema), async (req, res) => {
  const { department, semester } = req.body as z.infer<typeof promoteSchema>;
  const filter = { role: 'student' as const, department, semester, status: { $ne: 'graduated' as const } };
  if (semester === 8) {
    const grads = await collections.users().find(filter).toArray();
    const csv = toCsv(grads.map((s) => ({ name: s.fullName, rollNo: s.idNumber, department: s.department, email: s.email, graduationYear: s.graduationYear })));
    // Graduates are archived (login disabled), not deleted, so records are never lost.
    await collections.users().updateMany(filter, { $set: { status: 'graduated', updatedAt: new Date() } });
    return res.json({ success: true, count: grads.length, message: `Graduated ${grads.length} students`, csv });
  }
  const { modifiedCount } = await collections.users().updateMany(filter, { $set: { semester: semester + 1 }, $currentDate: { updatedAt: true } });
  res.json({ success: true, count: modifiedCount, message: `Promoted ${modifiedCount} students to semester ${semester + 1}` });
});
