import { Router } from 'express';
import { z } from 'zod';
import { collections, nextSequence } from '../db.js';
import { forbidden, notFound } from '../lib/errors.js';
import { me, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { emitTo } from '../realtime.js';
import { ADMIN_DEPARTMENTS, COMPLAINT_STATUSES } from '../types.js';

export const complaintsRouter = Router();
complaintsRouter.use(requireAuth);

const createSchema = z.object({
  title: z.string().trim().min(4).max(100),
  category: z.string().trim().min(2).max(40),
  description: z.string().trim().min(10).max(2000),
  assignedTo: z.enum(ADMIN_DEPARTMENTS),
});

complaintsRouter.post('/', validate(createSchema), async (req, res) => {
  const user = me(req);
  const now = new Date();
  const code = `CMP-${1000 + (await nextSequence('complaint'))}`;
  const doc = {
    ...req.body,
    code,
    studentId: user._id,
    studentName: user.fullName,
    requesterRole: user.role,
    status: 'Pending' as const,
    adminResponse: '',
    createdAt: now,
    updatedAt: now,
  };
  const { insertedId } = await collections.complaints().insertOne(doc as never);
  const complaint = { ...doc, _id: insertedId };
  emitTo(`dept:${doc.assignedTo}`, 'complaint:new', complaint);
  res.status(201).json({ success: true, complaint });
});

complaintsRouter.get('/mine', async (req, res) => {
  const complaints = await collections.complaints().find({ studentId: me(req)._id }).sort({ createdAt: -1 }).toArray();
  res.json({ success: true, complaints });
});

/** Admins see their own department's queue; the Academic office can see every queue. */
complaintsRouter.get('/queue', requireRole(['admin']), validate(z.object({ dept: z.enum(ADMIN_DEPARTMENTS).optional(), status: z.enum(COMPLAINT_STATUSES).optional() }), 'query'), async (req, res) => {
  const user = me(req);
  const q = req.query as { dept?: string; status?: string };
  const dept = user.department === 'Academic' ? q.dept : user.department;
  const filter: Record<string, unknown> = {};
  if (dept) filter.assignedTo = dept;
  if (q.status) filter.status = q.status;
  const complaints = await collections.complaints().find(filter).sort({ createdAt: -1 }).limit(300).toArray();
  const counts = await collections
    .complaints()
    .aggregate<{ _id: string; n: number }>([{ $match: dept ? { assignedTo: dept } : {} }, { $group: { _id: '$status', n: { $sum: 1 } } }])
    .toArray();
  res.json({ success: true, complaints, counts: Object.fromEntries(counts.map((c) => [c._id, c.n])) });
});

const updateSchema = z.object({ status: z.enum(COMPLAINT_STATUSES).optional(), adminResponse: z.string().trim().max(1000).optional() });

complaintsRouter.patch('/:code', requireRole(['admin']), validate(updateSchema), async (req, res) => {
  const user = me(req);
  const complaint = await collections.complaints().findOne({ code: req.params.code as string });
  if (!complaint) throw notFound('Complaint not found');
  if (user.department !== complaint.assignedTo && user.department !== 'Academic') throw forbidden('This complaint belongs to another office');
  const set = Object.fromEntries(Object.entries(req.body).filter(([, v]) => v !== undefined));
  const updated = await collections.complaints().findOneAndUpdate({ _id: complaint._id }, { $set: { ...set, updatedAt: new Date() } }, { returnDocument: 'after' });
  emitTo(`user:${complaint.studentId.toHexString()}`, 'complaint:updated', updated);
  res.json({ success: true, complaint: updated });
});
