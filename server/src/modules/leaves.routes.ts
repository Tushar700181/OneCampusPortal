import { Router } from 'express';
import { z } from 'zod';
import { collections } from '../db.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { idParam, oid } from '../lib/ids.js';
import { me, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { emitTo } from '../realtime.js';

export const leavesRouter = Router();
leavesRouter.use(requireAuth);

const optText = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));
const phone = z.string().trim().regex(/^[0-9+\-\s]{7,15}$/, 'must be a phone number');

/** Matches v1's Leave & Mess Rebate form: leave details plus optional mess rebate for the days away. */
const applySchema = z
  .object({
    leaveType: z.enum(['Home', 'Medical', 'Outing', 'Academic', 'Other', 'Family Emergency', 'Personal Work', 'Festival/Holiday']),
    reason: z.string().trim().max(500).default(''),
    fromDate: z.coerce.date(),
    toDate: z.coerce.date(),
    outTime: optText(5),
    destination: z.string().trim().min(2).max(200),
    parentContact: phone,
    parentName: optText(80),
    studentPhone: phone.optional(),
    alternatePhone: phone.optional().or(z.literal('').transform(() => undefined)),
    semester: z.coerce.number().int().min(1).max(8).optional(),
    branch: optText(30),
    messRebate: z
      .object({ reason: z.string().trim().min(2).max(60), from: z.coerce.date(), to: z.coerce.date() })
      .refine((m) => m.to >= m.from, { path: ['to'], message: 'must be on or after the start date' })
      .optional(),
  })
  .refine((v) => v.toDate >= v.fromDate, { path: ['toDate'], message: 'must be on or after the start date' });

leavesRouter.post('/', requireRole(['student']), validate(applySchema), async (req, res) => {
  const user = me(req);
  const overlapping = await collections.leaves().findOne({
    userId: user._id,
    status: { $in: ['Pending', 'Approved'] },
    fromDate: { $lte: req.body.toDate },
    toDate: { $gte: req.body.fromDate },
  });
  if (overlapping) throw badRequest('You already have a leave for these dates');
  const now = new Date();
  const { messRebate, ...rest } = req.body as z.infer<typeof applySchema>;
  const doc = {
    ...rest,
    ...(messRebate && { messRebate: { ...messRebate, days: Math.round((+messRebate.to - +messRebate.from) / 86400000) + 1 } }),
    userId: user._id,
    studentName: user.fullName,
    idNumber: user.idNumber,
    roomNo: user.roomNo,
    hostelName: user.hostelName,
    status: 'Pending' as const,
    createdAt: now,
    updatedAt: now,
  };
  const { insertedId } = await collections.leaves().insertOne(doc as never);
  emitTo('dept:Hostel', 'leave:new', { ...doc, _id: insertedId });
  res.status(201).json({ success: true, leave: { ...doc, _id: insertedId } });
});

leavesRouter.get('/mine', async (req, res) => {
  const leaves = await collections.leaves().find({ userId: me(req)._id }).sort({ createdAt: -1 }).toArray();
  res.json({ success: true, leaves });
});

leavesRouter.get('/all', requireRole(['admin'], ['Hostel', 'Academic', 'Mess']), async (_req, res) => {
  const leaves = await collections.leaves().find({}).sort({ createdAt: -1 }).limit(500).toArray();
  const onLeaveNow = leaves.filter((l) => l.status === 'Approved' && l.fromDate <= new Date() && !l.actualReturnDate).length;
  res.json({ success: true, leaves, onLeaveNow });
});

const decideSchema = z.object({ status: z.enum(['Approved', 'Rejected']), adminComment: z.string().trim().max(300).optional() });

leavesRouter.patch('/:id/status', requireRole(['admin'], ['Hostel']), validate(idParam, 'params'), validate(decideSchema), async (req, res) => {
  const leave = await collections.leaves().findOneAndUpdate(
    { _id: oid(req.params.id as string), status: 'Pending' },
    { $set: { ...req.body, updatedAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (!leave) throw notFound('No pending leave with that id');
  emitTo(`user:${leave.userId.toHexString()}`, 'leave:updated', leave);
  res.json({ success: true, leave });
});

leavesRouter.patch('/:id/return', validate(idParam, 'params'), async (req, res) => {
  const user = me(req);
  const leave = await collections.leaves().findOne({ _id: oid(req.params.id as string) });
  if (!leave) throw notFound('Leave not found');
  const isHostelAdmin = user.role === 'admin' && user.department === 'Hostel';
  if (!leave.userId.equals(user._id) && !isHostelAdmin) throw forbidden();
  if (leave.status !== 'Approved') throw badRequest('Only approved leaves can be marked as returned');
  const updated = await collections.leaves().findOneAndUpdate(
    { _id: leave._id },
    { $set: { status: 'Returned', actualReturnDate: new Date(), updatedAt: new Date() } },
    { returnDocument: 'after' },
  );
  res.json({ success: true, leave: updated });
});
