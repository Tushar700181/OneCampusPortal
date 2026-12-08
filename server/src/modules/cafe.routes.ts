import { Router, type Request } from 'express';
import { z } from 'zod';
import { collections } from '../db.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { idParam, objectIdString, oid } from '../lib/ids.js';
import { imageUpload, saveToGridFS } from '../lib/upload.js';
import { me, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { emitTo } from '../realtime.js';
import { ORDER_STATUSES, type OrderStatus } from '../types.js';

export const cafeRouter = Router();

// ── Public browsing ──────────────────────────────────────────────────────────
cafeRouter.get('/cafes', async (_req, res) => {
  const cafes = await collections
    .menus()
    .aggregate<{ _id: string; items: number; rating: number; image: string }>([
      { $group: { _id: '$cafeName', items: { $sum: 1 }, rating: { $avg: { $cond: [{ $gt: ['$totalRatings', 0] }, '$averageRating', null] } }, image: { $first: '$image' } } },
      { $sort: { _id: 1 } },
    ])
    .toArray();
  const vendors = await collections.users().find({ role: 'cafe' }, { projection: { cafeName: 1 } }).toArray();
  const names = new Set([...cafes.map((c) => c._id), ...vendors.map((v) => v.cafeName).filter(Boolean)] as string[]);
  res.json({
    success: true,
    cafes: [...names].sort().map((name) => {
      const c = cafes.find((x) => x._id === name);
      return { name, items: c?.items ?? 0, rating: c?.rating ? Number(c.rating.toFixed(1)) : null, image: c?.image ?? null };
    }),
  });
});

cafeRouter.get('/cafes/:cafeName/menu', async (req, res) => {
  const items = await collections
    .menus()
    .find({ cafeName: req.params.cafeName }, { projection: { ratings: 0 } })
    .sort({ category: 1, name: 1 })
    .toArray();
  res.json({ success: true, items });
});

cafeRouter.get('/items/:id/reviews', validate(idParam, 'params'), async (req, res) => {
  const item = await collections.menus().findOne({ _id: oid(req.params.id as string) }, { projection: { ratings: { $slice: -20 }, name: 1 } });
  if (!item) throw notFound('Menu item not found');
  res.json({ success: true, reviews: (item.ratings ?? []).reverse() });
});

// ── Vendor menu management ───────────────────────────────────────────────────
const itemSchema = z.object({
  name: z.string().trim().min(2).max(60),
  price: z.coerce.number().positive().max(5000),
  image: z.string().trim().max(500).optional(),
  category: z.string().trim().max(30).optional(),
  veg: z.boolean().optional(),
  available: z.boolean().optional(),
});

const vendorOnly = [requireAuth, requireRole(['cafe'])];

async function ownItem(req: Request) {
  const item = await collections.menus().findOne({ _id: oid(req.params.id as string) });
  if (!item) throw notFound('Menu item not found');
  if (item.cafeName !== me(req).cafeName) throw forbidden('This item belongs to another cafe');
  return item;
}

/** Photo upload for a menu item (v1's "Click to upload image"); returns a URL to store on the item. */
cafeRouter.post('/items/photo', ...vendorOnly, imageUpload.single('photo'), async (req, res) => {
  if (!req.file) throw badRequest('Choose an image to upload');
  const id = await saveToGridFS(req.file, me(req)._id, 'menu');
  res.status(201).json({ success: true, url: `/api/files/${id.toHexString()}` });
});

cafeRouter.post('/items', ...vendorOnly, validate(itemSchema), async (req, res) => {
  const cafeName = me(req).cafeName;
  if (!cafeName) throw badRequest('Your vendor account has no cafe name');
  const doc = {
    ...req.body,
    image: req.body.image || '/assets/cafe/placeholder.svg',
    available: req.body.available ?? true,
    cafeName,
    ratings: [],
    averageRating: 0,
    totalRatings: 0,
    createdAt: new Date(),
  };
  const { insertedId } = await collections.menus().insertOne(doc as never);
  res.status(201).json({ success: true, item: { ...doc, _id: insertedId } });
});

cafeRouter.patch('/items/:id', ...vendorOnly, validate(idParam, 'params'), validate(itemSchema.partial()), async (req, res) => {
  const item = await ownItem(req);
  const updated = await collections.menus().findOneAndUpdate({ _id: item._id }, { $set: req.body }, { returnDocument: 'after', projection: { ratings: 0 } });
  res.json({ success: true, item: updated });
});

cafeRouter.delete('/items/:id', ...vendorOnly, validate(idParam, 'params'), async (req, res) => {
  const item = await ownItem(req);
  await collections.menus().deleteOne({ _id: item._id });
  res.json({ success: true });
});

// ── Ratings: one rating per user per item (re-rating replaces it) ────────────
const rateSchema = z.object({ rating: z.coerce.number().int().min(1).max(5), comment: z.string().trim().max(300).default('') });

cafeRouter.post('/items/:id/rate', requireAuth, validate(idParam, 'params'), validate(rateSchema), async (req, res) => {
  const user = me(req);
  const itemId = oid(req.params.id as string);
  const item = await collections.menus().findOne({ _id: itemId });
  if (!item) throw notFound('Menu item not found');
  const ratings = (item.ratings ?? []).filter((r) => !r.userId?.equals(user._id));
  ratings.push({ userId: user._id, rating: req.body.rating, comment: req.body.comment, date: new Date() });
  const averageRating = Number((ratings.reduce((s, r) => s + r.rating, 0) / ratings.length).toFixed(2));
  await collections.menus().updateOne({ _id: itemId }, { $set: { ratings, averageRating, totalRatings: ratings.length } });
  res.json({ success: true, averageRating, totalRatings: ratings.length });
});

// ── Orders ───────────────────────────────────────────────────────────────────
const orderSchema = z.object({
  cafeName: z.string().trim().min(1),
  items: z.array(z.object({ itemId: objectIdString, qty: z.coerce.number().int().min(1).max(20) })).min(1).max(30),
  paymentMethod: z.enum(['cash', 'upi']).default('cash'),
  phone: z.string().trim().max(20).optional(),
  location: z.string().trim().max(200).optional(),
});

cafeRouter.post('/orders', requireAuth, validate(orderSchema), async (req, res) => {
  const user = me(req);
  const body = req.body as z.infer<typeof orderSchema>;
  const ids = body.items.map((i) => oid(i.itemId));
  const menu = await collections.menus().find({ _id: { $in: ids }, cafeName: body.cafeName }).toArray();

  // Prices always come from the database, never from the client.
  const lines = body.items.map((line) => {
    const item = menu.find((m) => m._id.equals(line.itemId));
    if (!item) throw badRequest('One of the items is not on this cafe’s menu');
    if (!item.available) throw badRequest(`${item.name} is sold out right now`);
    return { itemId: item._id, name: item.name, qty: line.qty, price: item.price };
  });
  const total = lines.reduce((s, l) => s + l.qty * l.price, 0);
  const now = new Date();
  const order = {
    studentId: user._id,
    studentName: user.fullName,
    items: lines,
    total,
    cafeName: body.cafeName,
    status: 'Pending' as OrderStatus,
    paymentMethod: body.paymentMethod,
    phone: body.phone ?? user.phone,
    location: body.location,
    createdAt: now,
    updatedAt: now,
  };
  const { insertedId } = await collections.orders().insertOne(order as never);
  const saved = { ...order, _id: insertedId };
  emitTo(`cafe:${body.cafeName}`, 'order:new', saved);
  res.status(201).json({ success: true, order: saved });
});

cafeRouter.get('/orders/mine', requireAuth, async (req, res) => {
  const orders = await collections.orders().find({ studentId: me(req)._id }).sort({ createdAt: -1 }).limit(100).toArray();
  res.json({ success: true, orders });
});

cafeRouter.get('/orders/vendor', ...vendorOnly, async (req, res) => {
  const orders = await collections.orders().find({ cafeName: me(req).cafeName }).sort({ createdAt: -1 }).limit(200).toArray();
  res.json({ success: true, orders });
});

const NEXT: Record<OrderStatus, OrderStatus[]> = {
  Pending: ['Accepted', 'Cancelled'],
  Accepted: ['Preparing', 'Cancelled'],
  Preparing: ['Ready'],
  Ready: ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

cafeRouter.patch('/orders/:id/status', requireAuth, validate(idParam, 'params'), validate(z.object({ status: z.enum(ORDER_STATUSES) })), async (req, res) => {
  const user = me(req);
  const order = await collections.orders().findOne({ _id: oid(req.params.id as string) });
  if (!order) throw notFound('Order not found');
  const status = req.body.status as OrderStatus;

  const isVendor = user.role === 'cafe' && order.cafeName === user.cafeName;
  const isOwnerCancelling = order.studentId.equals(user._id) && status === 'Cancelled' && order.status === 'Pending';
  if (!isVendor && !isOwnerCancelling) throw forbidden('You cannot change this order');
  if (!NEXT[order.status].includes(status)) throw badRequest(`An order that is ${order.status} cannot move to ${status}`);

  const updated = await collections.orders().findOneAndUpdate({ _id: order._id }, { $set: { status, updatedAt: new Date() } }, { returnDocument: 'after' });
  emitTo(`user:${order.studentId.toHexString()}`, 'order:updated', updated);
  emitTo(`cafe:${order.cafeName}`, 'order:updated', updated);
  res.json({ success: true, order: updated });
});

cafeRouter.get('/vendor/stats', ...vendorOnly, async (req, res) => {
  const cafeName = me(req).cafeName;
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const [today] = await collections
    .orders()
    .aggregate([
      { $match: { cafeName, createdAt: { $gte: since }, status: { $ne: 'Cancelled' } } },
      { $group: { _id: null, orders: { $sum: 1 }, revenue: { $sum: '$total' } } },
    ])
    .toArray();
  const top = await collections
    .orders()
    .aggregate([
      { $match: { cafeName, status: { $ne: 'Cancelled' } } },
      { $unwind: '$items' },
      { $group: { _id: '$items.name', qty: { $sum: '$items.qty' } } },
      { $sort: { qty: -1 } },
      { $limit: 5 },
    ])
    .toArray();
  const active = await collections.orders().countDocuments({ cafeName, status: { $in: ['Pending', 'Accepted', 'Preparing', 'Ready'] } });
  res.json({ success: true, today: { orders: today?.orders ?? 0, revenue: today?.revenue ?? 0 }, active, topItems: top.map((t) => ({ name: t._id, qty: t.qty })) });
});
