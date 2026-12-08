import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { env } from '../config/env.js';
import { collections, files } from '../db.js';
import { clearSessionCookie, hashPassword, publicUser, setSessionCookie, signToken, verifyPassword } from '../lib/auth.js';
import { badRequest, conflict, notFound, unauthorized } from '../lib/errors.js';
import { objectIdString, oid } from '../lib/ids.js';
import { imageUpload, saveToGridFS } from '../lib/upload.js';
import { me, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ADMIN_DEPARTMENTS, type UserDoc } from '../types.js';

export const authRouter = Router();

const signupLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: env.NODE_ENV === 'test' ? 1000 : 20, standardHeaders: 'draft-8', legacyHeaders: false });
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'test' ? 1000 : 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  // Only failed attempts count, so people trying the demo accounts never lock each other out.
  skipSuccessfulRequests: true,
  message: { success: false, message: 'Too many attempts. Please wait a few minutes and try again.' },
});

const password = z.string().min(8, 'must be at least 8 characters').max(72);
const optStr = z.string().trim().max(200).optional().transform((v) => (v ? v : undefined));

const signupSchema = z
  .object({
    role: z.enum(['student', 'faculty', 'admin', 'tpo', 'cafe']).default('student'),
    fullName: z.string().trim().min(2).max(80),
    email: z.string().trim().toLowerCase().email(),
    password,
    signUpKey: z.string().optional(),
    idNumber: optStr,
    phone: optStr,
    gender: optStr,
    dob: z.coerce.date().optional(),
    department: optStr,
    branch: optStr,
    semester: z.coerce.number().int().min(1).max(8).optional(),
    graduationYear: z.coerce.number().int().min(2000).max(2100).optional(),
    hostelName: optStr,
    roomNo: optStr,
    cadre: optStr,
    focusAreas: optStr,
    cafeName: optStr,
    address: z.string().trim().max(300).optional().transform((v) => (v ? v : undefined)),
    position: optStr,
    designation: optStr,
  })
  .superRefine((v, ctx) => {
    if (v.role === 'student' && !v.idNumber) ctx.addIssue({ code: 'custom', path: ['idNumber'], message: 'Roll number is required' });
    if (v.role === 'cafe' && !v.cafeName) ctx.addIssue({ code: 'custom', path: ['cafeName'], message: 'Cafe name is required' });
    if (v.role === 'admin' && !ADMIN_DEPARTMENTS.includes(v.department as never))
      ctx.addIssue({ code: 'custom', path: ['department'], message: `must be one of ${ADMIN_DEPARTMENTS.join(', ')}` });
  });

const signupKeys: Record<string, string | undefined> = {
  faculty: env.FACULTY_SIGNUP_KEY,
  admin: env.ADMIN_SIGNUP_KEY,
  tpo: env.TPO_SIGNUP_KEY,
  cafe: env.VENDOR_SIGNUP_KEY,
};

authRouter.post('/signup', signupLimiter, validate(signupSchema), async (req, res) => {
  const body = req.body as z.infer<typeof signupSchema>;
  const requiredKey = signupKeys[body.role];
  if (requiredKey && body.signUpKey !== requiredKey) throw unauthorized(`Invalid ${body.role} verification key`);

  const users = collections.users();
  const now = new Date();
  const { signUpKey: _k, password: pw, ...profile } = body;
  const hashed = await hashPassword(pw);

  // Faculty can be pre-loaded by the admin office without a password; signing up activates that record.
  const stub = await users.findOne({ email: body.email, role: 'faculty', password: { $exists: false } });
  if (stub && body.role === 'faculty') {
    const set = Object.fromEntries(Object.entries(profile).filter(([, v]) => v !== undefined));
    await users.updateOne({ _id: stub._id }, { $set: { ...set, password: hashed, isActivated: true, updatedAt: now } });
    const user = (await users.findOne({ _id: stub._id }))!;
    setSessionCookie(res, signToken(user));
    return res.status(201).json({ success: true, message: 'Faculty account activated', user: publicUser(user) });
  }

  if (await users.findOne({ email: body.email })) throw conflict('That email is already registered');
  if (body.idNumber && (await users.findOne({ idNumber: body.idNumber }))) throw conflict('That roll / ID number is already registered');

  const doc = {
    ...profile,
    password: hashed,
    favorites: [],
    savedLocations: [],
    status: 'active' as const,
    createdAt: now,
    updatedAt: now,
  };
  const { insertedId } = await users.insertOne(doc as unknown as UserDoc);
  const user = (await users.findOne({ _id: insertedId }))!;
  setSessionCookie(res, signToken(user));
  res.status(201).json({ success: true, message: 'Account created', user: publicUser(user) });
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

authRouter.post('/login', authLimiter, validate(loginSchema), async (req, res) => {
  const { email, password: pw } = req.body as z.infer<typeof loginSchema>;
  const user = await collections.users().findOne({ email });
  if (!user || user.status === 'graduated' || !(await verifyPassword(pw, user.password))) {
    throw unauthorized('Invalid email or password');
  }
  const token = signToken(user);
  setSessionCookie(res, token);
  res.json({ success: true, user: publicUser(user), token });
});

authRouter.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ success: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ success: true, user: publicUser(me(req)) });
});

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  phone: optStr,
  address: optStr,
  hostelName: optStr,
  roomNo: optStr,
  focusAreas: optStr,
  cabin: optStr,
  showTimetable: z.boolean().optional(),
});

authRouter.patch('/me', requireAuth, validate(profileSchema), async (req, res) => {
  const set = Object.fromEntries(Object.entries(req.body).filter(([, v]) => v !== undefined));
  const user = await collections
    .users()
    .findOneAndUpdate({ _id: me(req)._id }, { $set: { ...set, updatedAt: new Date() } }, { returnDocument: 'after' });
  res.json({ success: true, user: publicUser(user!) });
});

const changePasswordSchema = z.object({ currentPassword: z.string(), newPassword: password });
authRouter.post('/me/password', requireAuth, validate(changePasswordSchema), async (req, res) => {
  const user = me(req);
  if (env.DEMO_MODE && user.email.endsWith('@onecampus.demo')) throw badRequest('Demo accounts are shared, so their password can’t be changed');
  if (!(await verifyPassword(req.body.currentPassword, user.password))) throw badRequest('Current password is incorrect');
  await collections.users().updateOne({ _id: user._id }, { $set: { password: await hashPassword(req.body.newPassword), updatedAt: new Date() } });
  res.json({ success: true, message: 'Password updated' });
});

authRouter.post('/me/avatar', requireAuth, imageUpload.single('avatar'), async (req, res) => {
  if (!req.file) throw badRequest('Choose an image to upload');
  const user = me(req);
  const id = await saveToGridFS(req.file, user._id, 'avatar');
  if (user.avatarId) await files().delete(user.avatarId).catch(() => undefined);
  await collections.users().updateOne({ _id: user._id }, { $set: { avatarId: id, updatedAt: new Date() } });
  res.json({ success: true, avatarUrl: `/api/files/${id.toHexString()}` });
});

// ── Saved delivery locations (max 3) ─────────────────────────────────────────
const locationSchema = z.object({ label: z.string().trim().min(1).max(30), address: z.string().trim().min(3).max(200) });

authRouter.post('/me/locations', requireAuth, validate(locationSchema), async (req, res) => {
  const user = me(req);
  if ((user.savedLocations ?? []).length >= 3) throw badRequest('You can save up to 3 locations');
  const location = { id: new ObjectId().toHexString(), ...req.body };
  await collections.users().updateOne({ _id: user._id }, { $push: { savedLocations: location } });
  res.status(201).json({ success: true, location });
});

authRouter.delete('/me/locations/:locationId', requireAuth, async (req, res) => {
  await collections.users().updateOne({ _id: me(req)._id }, { $pull: { savedLocations: { id: req.params.locationId as string } } });
  res.json({ success: true });
});

authRouter.put('/me/locations/active', requireAuth, validate(z.object({ locationId: z.string().min(1) })), async (req, res) => {
  await collections.users().updateOne({ _id: me(req)._id }, { $set: { activeLocationId: req.body.locationId } });
  res.json({ success: true });
});

// ── Favourite menu items ─────────────────────────────────────────────────────
authRouter.get('/me/favorites', requireAuth, async (req, res) => {
  const ids = me(req).favorites ?? [];
  const items = ids.length ? await collections.menus().find({ _id: { $in: ids } }, { projection: { ratings: 0 } }).toArray() : [];
  res.json({ success: true, items });
});

authRouter.post('/me/favorites/:itemId', requireAuth, validate(z.object({ itemId: objectIdString }), 'params'), async (req, res) => {
  const user = me(req);
  const itemId = oid(req.params.itemId as string);
  if (!(await collections.menus().findOne({ _id: itemId }))) throw notFound('Menu item not found');
  const isFav = (user.favorites ?? []).some((f) => f.equals(itemId));
  await collections.users().updateOne({ _id: user._id }, isFav ? { $pull: { favorites: itemId } } : { $addToSet: { favorites: itemId } });
  res.json({ success: true, isFavorite: !isFav });
});
