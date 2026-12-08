import { Router } from 'express';
import { collections } from '../db.js';
import { campusClock } from '../lib/time.js';
import { me, requireAuth } from '../middleware/auth.js';

export const dashboardRouter = Router();

/** One call that powers the home screen for any role. */
dashboardRouter.get('/', requireAuth, async (req, res) => {
  const user = me(req);
  const today = campusClock().date;
  const [activeOrders, openComplaints, pendingLeaves, upcomingDrives, myApplications, appointments] = await Promise.all([
    collections.orders().countDocuments({ studentId: user._id, status: { $in: ['Pending', 'Accepted', 'Preparing', 'Ready'] } }),
    collections.complaints().countDocuments({ studentId: user._id, status: { $in: ['Pending', 'In Progress'] } }),
    collections.leaves().countDocuments({ userId: user._id, status: 'Pending' }),
    collections.drives().find({ deadline: { $gte: today } }).sort({ deadline: 1 }).limit(3).toArray(),
    collections.applications().countDocuments({ userId: user._id }),
    collections.appointments().countDocuments(user.role === 'faculty' ? { facultyId: user._id, status: 'pending' } : { studentId: user._id, status: 'pending' }),
  ]);
  res.json({ success: true, clock: campusClock(), activeOrders, openComplaints, pendingLeaves, upcomingDrives, myApplications, appointments });
});
