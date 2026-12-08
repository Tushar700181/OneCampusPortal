import { Router } from 'express';
import { z } from 'zod';
import { collections } from '../db.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { idParam, objectIdString, oid } from '../lib/ids.js';
import { parseCsv } from '../lib/csv.js';
import { campusClock } from '../lib/time.js';
import { pdfUpload, saveToGridFS } from '../lib/upload.js';
import { me, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import type { ApplicationDoc, PastOfferDoc } from '../types.js';

export const placementsRouter = Router();
const tpoOnly = [requireAuth, requireRole(['tpo'])];

const packageNum = (p: string) => parseFloat(String(p).replace(/[^0-9.]/g, '')) || 0;

// ── Drives ───────────────────────────────────────────────────────────────────
placementsRouter.get('/drives', async (req, res) => {
  const includePast = req.query.all === '1';
  const today = campusClock().date;
  const drives = await collections
    .drives()
    .find(includePast ? {} : { deadline: { $gte: today } })
    .sort({ deadline: 1 })
    .toArray();
  const counts = await collections
    .applications()
    .aggregate<{ _id: unknown; n: number }>([{ $group: { _id: '$driveId', n: { $sum: 1 } } }])
    .toArray();
  res.json({
    success: true,
    drives: drives.map((d) => ({ ...d, applicants: counts.find((c) => String(c._id) === String(d._id))?.n ?? 0 })),
  });
});

const driveSchema = z.object({
  company: z.string().trim().min(2).max(60),
  role: z.string().trim().min(2).max(80),
  package: z.string().trim().min(1).max(30),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD'),
  location: z.string().trim().max(60).optional(),
  eligibility: z.string().trim().max(200).optional(),
  description: z.string().trim().max(2000).optional(),
});

placementsRouter.post('/drives', ...tpoOnly, validate(driveSchema), async (req, res) => {
  if (req.body.deadline < campusClock().date) throw badRequest('Deadline must be today or later');
  const doc = { ...req.body, createdAt: new Date() };
  const { insertedId } = await collections.drives().insertOne(doc as never);
  res.status(201).json({ success: true, drive: { ...doc, _id: insertedId } });
});

placementsRouter.delete('/drives/:id', ...tpoOnly, validate(idParam, 'params'), async (req, res) => {
  const { deletedCount } = await collections.drives().deleteOne({ _id: oid(req.params.id as string) });
  if (!deletedCount) throw notFound('Drive not found');
  res.json({ success: true });
});

placementsRouter.get('/drives/:id/applications', ...tpoOnly, validate(idParam, 'params'), async (req, res) => {
  const apps = await collections.applications().find({ driveId: oid(req.params.id as string) }).sort({ appliedAt: -1 }).toArray();
  res.json({ success: true, applications: apps.map(withResumeUrl) });
});

placementsRouter.patch(
  '/applications/:id',
  ...tpoOnly,
  validate(idParam, 'params'),
  validate(z.object({ status: z.enum(['Applied', 'Shortlisted', 'Selected', 'Rejected']) })),
  async (req, res) => {
    const app = await collections.applications().findOneAndUpdate({ _id: oid(req.params.id as string) }, { $set: { status: req.body.status } }, { returnDocument: 'after' });
    if (!app) throw notFound('Application not found');
    res.json({ success: true, application: withResumeUrl(app) });
  },
);

// ── Student side ─────────────────────────────────────────────────────────────
const withResumeUrl = (a: ApplicationDoc) => ({ ...a, resumeUrl: a.resumeId ? `/api/files/${a.resumeId.toHexString()}` : null });

const applySchema = z.object({
  driveId: objectIdString,
  skills: z.string().trim().min(2).max(500),
  mobile: z.string().trim().max(20).optional(),
  useSavedResume: z.enum(['true', 'false']).optional(),
});

placementsRouter.post('/apply', requireAuth, requireRole(['student']), pdfUpload.single('resume'), validate(applySchema), async (req, res) => {
  const user = me(req);
  const drive = await collections.drives().findOne({ _id: oid(req.body.driveId) });
  if (!drive) throw notFound('Drive not found');
  if (drive.deadline < campusClock().date) throw badRequest('Applications for this drive have closed');
  if (await collections.applications().findOne({ userId: user._id, driveId: drive._id })) throw conflict('You have already applied to this drive');

  let resumeId = req.file ? await saveToGridFS(req.file, user._id, 'resume') : undefined;
  if (!resumeId) {
    const last = await collections.applications().findOne({ userId: user._id, resumeId: { $exists: true } }, { sort: { appliedAt: -1 } });
    resumeId = last?.resumeId;
  }
  if (!resumeId) throw badRequest('Attach your resume as a PDF');

  const app = {
    userId: user._id,
    driveId: drive._id,
    company: drive.company,
    role: drive.role,
    skills: req.body.skills,
    resumeId,
    studentDetails: { fullName: user.fullName, idNumber: user.idNumber, department: user.department ?? user.branch, email: user.email, mobile: req.body.mobile ?? user.phone },
    status: 'Applied' as const,
    appliedAt: new Date(),
  };
  const { insertedId } = await collections.applications().insertOne(app as never);
  res.status(201).json({ success: true, application: withResumeUrl({ ...app, _id: insertedId } as ApplicationDoc) });
});

placementsRouter.get('/applications/mine', requireAuth, async (req, res) => {
  const apps = await collections.applications().find({ userId: me(req)._id }).sort({ appliedAt: -1 }).toArray();
  res.json({ success: true, applications: apps.map(withResumeUrl) });
});

// ── Alumni & statistics ──────────────────────────────────────────────────────
placementsRouter.get('/alumni', async (_req, res) => {
  res.json({ success: true, alumni: await collections.alumni().find({}).sort({ batch: -1 }).toArray() });
});

const alumniSchema = z.object({
  name: z.string().trim().min(2).max(60),
  batch: z.string().trim().min(4).max(10),
  company: z.string().trim().min(2).max(60),
  position: z.string().trim().max(80).optional(),
  linkedin: z.string().trim().url().optional().or(z.literal('').transform(() => undefined)),
});

placementsRouter.post('/alumni', ...tpoOnly, validate(alumniSchema), async (req, res) => {
  const doc = { ...req.body, createdAt: new Date() };
  const { insertedId } = await collections.alumni().insertOne(doc as never);
  res.status(201).json({ success: true, alumnus: { ...doc, _id: insertedId } });
});

/** Statistics are computed live from past offers with one aggregation instead of a stale snapshot. */
placementsRouter.get('/stats', async (_req, res) => {
  res.json({ success: true, stats: await computeStats() });
});

export async function computeStats() {
  const offers = collections.pastOffers();
  const latest = await offers.find({}).sort({ year: -1 }).limit(1).next();
  if (!latest) return null;
  const year = latest.year;
  const [overall] = await offers
    .aggregate<{ highest: number; average: number; companies: string[]; total: number }>([
      { $group: { _id: null, highest: { $max: '$packageNum' }, average: { $avg: '$packageNum' }, companies: { $addToSet: '$company' }, total: { $sum: 1 } } },
    ])
    .toArray();
  const yearly = await offers.aggregate<{ _id: number; offers: number; avg: number }>([{ $group: { _id: '$year', offers: { $sum: 1 }, avg: { $avg: '$packageNum' } } }, { $sort: { _id: 1 } }]).toArray();
  const branches = await offers.aggregate<{ _id: string; count: number }>([{ $match: { year } }, { $group: { _id: '$branch', count: { $sum: 1 } } }, { $sort: { count: -1 } }]).toArray();
  const topCompanies = await offers
    .aggregate<{ _id: string; offers: number; best: number }>([{ $group: { _id: '$company', offers: { $sum: 1 }, best: { $max: '$packageNum' } } }, { $sort: { offers: -1, best: -1 } }, { $limit: 8 }])
    .toArray();
  const yearOffers = await offers.find({ year }, { projection: { packageNum: 1 } }).toArray();
  const ranges = [
    { label: '< 5 LPA', min: 0, max: 5 },
    { label: '5–10 LPA', min: 5, max: 10 },
    { label: '10–15 LPA', min: 10, max: 15 },
    { label: '15–25 LPA', min: 15, max: 25 },
    { label: '25+ LPA', min: 25, max: Infinity },
  ].map((r) => ({ label: r.label, count: yearOffers.filter((o) => o.packageNum >= r.min && o.packageNum < r.max).length }));

  return {
    latestYear: year,
    offersThisYear: yearOffers.length,
    totalOffers: overall.total,
    highestPackage: overall.highest,
    averagePackage: Number(overall.average.toFixed(1)),
    companiesVisited: overall.companies.length,
    yearly: yearly.map((y) => ({ year: y._id, offers: y.offers, average: Number(y.avg.toFixed(1)) })),
    branches: branches.map((b) => ({ branch: b._id, count: b.count })),
    packageBands: ranges,
    topCompanies: topCompanies.map((c) => ({ company: c._id, offers: c.offers, best: c.best })),
  };
}

// ── TPO bulk CSV import ──────────────────────────────────────────────────────
const bulkSchema = z.object({ type: z.enum(['drives', 'alumni', 'offers']), csv: z.string().min(10).max(2_000_000) });

placementsRouter.post('/import', ...tpoOnly, validate(bulkSchema), async (req, res) => {
  const rows = parseCsv(req.body.csv);
  if (!rows.length) throw badRequest('The CSV needs a header row and at least one data row');
  const now = new Date();
  const errors: string[] = [];

  if (req.body.type === 'offers') {
    const docs = rows.flatMap((r, i) => {
      const year = parseInt(r.year, 10);
      if (!r.company || !r.package || !year) {
        errors.push(`Row ${i + 2}: needs company, package and year`);
        return [];
      }
      return [{ name: r.name, company: r.company, branch: r.branch || 'Other', year, package: r.package, packageNum: packageNum(r.package), createdAt: now }];
    });
    if (docs.length) await collections.pastOffers().insertMany(docs as PastOfferDoc[]);
    return res.json({ success: true, inserted: docs.length, errors });
  }

  const schema = req.body.type === 'drives' ? driveSchema : alumniSchema;
  const docs = rows.flatMap((r, i) => {
    const parsed = schema.safeParse(r);
    if (!parsed.success) {
      errors.push(`Row ${i + 2}: ${parsed.error.issues[0].path.join('.')} ${parsed.error.issues[0].message}`);
      return [];
    }
    return [{ ...parsed.data, createdAt: now }];
  });
  if (docs.length) await (req.body.type === 'drives' ? collections.drives() : collections.alumni()).insertMany(docs as never[]);
  res.json({ success: true, inserted: docs.length, errors });
});
