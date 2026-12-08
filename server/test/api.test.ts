/**
 * End-to-end API tests against a real MongoDB (a service container in CI).
 * Run locally with: RUN_DB_TESTS=1 MONGO_URI=mongodb://localhost:27017/onecampus_test npm test
 */
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Express } from 'express';

const enabled = process.env.RUN_DB_TESTS === '1';

describe.runIf(enabled)('OneCampus API', () => {
  let app: Express;
  let db: typeof import('../src/db.js');
  let seedMod: typeof import('../src/scripts/seed.js');

  beforeAll(async () => {
    db = await import('../src/db.js');
    seedMod = await import('../src/scripts/seed.js');
    const { createApp } = await import('../src/app.js');
    await db.connectDB();
    app = createApp();
  });
  beforeEach(async () => {
    await seedMod.seed();
  });
  afterAll(async () => {
    await db.getDB().dropDatabase();
    await db.disconnectDB();
  });

  const login = async (email: string) => {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/login').send({ email, password: seedMod.DEMO_PASSWORD });
    expect(res.status).toBe(200);
    return agent;
  };

  describe('auth', () => {
    it('reports health', async () => {
      const res = await request(app).get('/api/health');
      expect(res.body).toMatchObject({ status: 'ok', db: 'up' });
    });

    it('logs in with an httpOnly cookie and returns the profile without the password', async () => {
      const res = await request(app).post('/api/auth/login').send({ email: 'STUDENT@onecampus.demo ', password: seedMod.DEMO_PASSWORD });
      expect(res.status).toBe(200);
      expect(res.headers['set-cookie'][0]).toMatch(/oc_session=.+HttpOnly/i);
      expect(res.body.user.password).toBeUndefined();
      expect(res.body.user.role).toBe('student');
    });

    it('rejects a wrong password', async () => {
      const res = await request(app).post('/api/auth/login').send({ email: 'student@onecampus.demo', password: 'nope-nope' });
      expect(res.status).toBe(401);
    });

    it('ignores the old x-user-id header (impersonation is no longer possible)', async () => {
      const admin = await db.collections.users().findOne({ email: 'academic@onecampus.demo' });
      const res = await request(app).get('/api/auth/me').set('x-user-id', admin!._id.toHexString());
      expect(res.status).toBe(401);
    });

    it('signs up a student and validates input', async () => {
      const bad = await request(app).post('/api/auth/signup').send({ fullName: 'A', email: 'not-an-email', password: '123' });
      expect(bad.status).toBe(400);
      const ok = await request(app)
        .post('/api/auth/signup')
        .send({ fullName: 'New Student', email: 'new@onecampus.demo', password: 'longenough1', idNumber: '125CS0001', semester: 1 });
      expect(ok.status).toBe(201);
      const dup = await request(app).post('/api/auth/signup').send({ fullName: 'Again', email: 'new@onecampus.demo', password: 'longenough1', idNumber: '125CS0002' });
      expect(dup.status).toBe(409);
    });

    it('requires the verification key for staff roles', async () => {
      const res = await request(app).post('/api/auth/signup').send({ role: 'admin', department: 'Hostel', fullName: 'Fake Admin', email: 'fake@x.com', password: 'longenough1', signUpKey: 'wrong' });
      expect(res.status).toBe(401);
    });

    it('logs out', async () => {
      const agent = await login('student@onecampus.demo');
      await agent.post('/api/auth/logout').expect(200);
      await agent.get('/api/auth/me').expect(401);
    });
  });

  describe('cafe & orders', () => {
    it('lists cafes and menus publicly', async () => {
      const cafes = await request(app).get('/api/cafe/cafes');
      expect(cafes.body.cafes.map((c: { name: string }) => c.name)).toEqual(['Main Canteen', 'Night Cafe']);
      const menu = await request(app).get('/api/cafe/cafes/Main Canteen/menu');
      expect(menu.body.items.length).toBeGreaterThan(5);
      expect(menu.body.items[0].ratings).toBeUndefined();
    });

    it('computes the order total on the server, ignoring client prices', async () => {
      const menu = (await request(app).get('/api/cafe/cafes/Main Canteen/menu')).body.items;
      const student = await login('student@onecampus.demo');
      const res = await student.post('/api/cafe/orders').send({ cafeName: 'Main Canteen', items: [{ itemId: menu[0]._id, qty: 2, price: 1 }], total: 2 });
      expect(res.status).toBe(201);
      expect(res.body.order.total).toBe(menu[0].price * 2);
    });

    it('rejects items from another cafe', async () => {
      const night = (await request(app).get('/api/cafe/cafes/Night Cafe/menu')).body.items;
      const student = await login('student@onecampus.demo');
      const res = await student.post('/api/cafe/orders').send({ cafeName: 'Main Canteen', items: [{ itemId: night[0]._id, qty: 1 }] });
      expect(res.status).toBe(400);
    });

    it('lets only the owning vendor move an order through valid states', async () => {
      const menu = (await request(app).get('/api/cafe/cafes/Main Canteen/menu')).body.items;
      const student = await login('student@onecampus.demo');
      const order = (await student.post('/api/cafe/orders').send({ cafeName: 'Main Canteen', items: [{ itemId: menu[1]._id, qty: 1 }] })).body.order;

      const otherVendor = await login('nightcafe@onecampus.demo');
      await otherVendor.patch(`/api/cafe/orders/${order._id}/status`).send({ status: 'Accepted' }).expect(403);

      const vendor = await login('canteen@onecampus.demo');
      await vendor.patch(`/api/cafe/orders/${order._id}/status`).send({ status: 'Delivered' }).expect(400);
      const ok = await vendor.patch(`/api/cafe/orders/${order._id}/status`).send({ status: 'Accepted' });
      expect(ok.body.order.status).toBe('Accepted');
      await student.patch(`/api/cafe/orders/${order._id}/status`).send({ status: 'Cancelled' }).expect(403);
    });

    it('stops a vendor from editing another cafe’s menu', async () => {
      const menu = (await request(app).get('/api/cafe/cafes/Main Canteen/menu')).body.items;
      const otherVendor = await login('nightcafe@onecampus.demo');
      await otherVendor.patch(`/api/cafe/items/${menu[0]._id}`).send({ price: 1 }).expect(403);
      const student = await login('student@onecampus.demo');
      await student.post('/api/cafe/items').send({ name: 'Hack', price: 1 }).expect(403);
    });

    it('keeps one rating per user per item', async () => {
      const menu = (await request(app).get('/api/cafe/cafes/Night Cafe/menu')).body.items;
      const student = await login('student@onecampus.demo');
      const first = await student.post(`/api/cafe/items/${menu[0]._id}/rate`).send({ rating: 5 });
      const again = await student.post(`/api/cafe/items/${menu[0]._id}/rate`).send({ rating: 1 });
      expect(again.body.totalRatings).toBe(first.body.totalRatings);
    });
  });

  describe('complaints & leaves', () => {
    it('routes complaints to the right office only', async () => {
      const student = await login('student@onecampus.demo');
      const created = await student.post('/api/complaints').send({ title: 'Broken fan in room', category: 'Maintenance', description: 'The ceiling fan stopped working.', assignedTo: 'Hostel' });
      expect(created.body.complaint.code).toMatch(/^CMP-\d+$/);

      const mess = await login('mess@onecampus.demo');
      const messQueue = (await mess.get('/api/complaints/queue')).body.complaints;
      expect(messQueue.every((c: { assignedTo: string }) => c.assignedTo === 'Mess')).toBe(true);
      await mess.patch(`/api/complaints/${created.body.complaint.code}`).send({ status: 'Resolved' }).expect(403);

      const hostel = await login('hostel@onecampus.demo');
      const res = await hostel.patch(`/api/complaints/${created.body.complaint.code}`).send({ status: 'In Progress', adminResponse: 'Electrician assigned' });
      expect(res.body.complaint.status).toBe('In Progress');
      await student.get('/api/complaints/queue').expect(403);
    });

    it('runs the leave workflow', async () => {
      const student = await login('student@onecampus.demo');
      const from = new Date(Date.now() + 10 * 86400000).toISOString();
      const to = new Date(Date.now() + 12 * 86400000).toISOString();
      const body = { leaveType: 'Home', reason: 'Family function', fromDate: from, toDate: to, destination: 'Chennai', parentContact: '9876543210' };
      const leave = (await student.post('/api/leaves').send(body)).body.leave;
      await student.post('/api/leaves').send(body).expect(400); // overlapping
      await student.patch(`/api/leaves/${leave._id}/return`).expect(400); // not approved yet

      const mess = await login('mess@onecampus.demo');
      await mess.patch(`/api/leaves/${leave._id}/status`).send({ status: 'Approved' }).expect(403);
      const hostel = await login('hostel@onecampus.demo');
      await hostel.patch(`/api/leaves/${leave._id}/status`).send({ status: 'Approved' }).expect(200);
      const returned = await student.patch(`/api/leaves/${leave._id}/return`);
      expect(returned.body.leave.status).toBe('Returned');
    });

    it('stores a mess rebate with its day count', async () => {
      const student = await login('student@onecampus.demo');
      const from = new Date(Date.now() + 40 * 86400000);
      const to = new Date(from.getTime() + 3 * 86400000);
      const res = await student.post('/api/leaves').send({
        leaveType: 'Festival/Holiday', fromDate: from.toISOString(), toDate: to.toISOString(), destination: 'Vizag', parentContact: '9876543210',
        messRebate: { reason: 'Going home for the festival', from: from.toISOString(), to: to.toISOString() },
      });
      expect(res.status).toBe(201);
      expect(res.body.leave.messRebate.days).toBe(4);
      const bad = await student.post('/api/leaves').send({
        leaveType: 'Home', fromDate: new Date(Date.now() + 60 * 86400000).toISOString(), toDate: new Date(Date.now() + 61 * 86400000).toISOString(), destination: 'Pune', parentContact: '9876543210',
        messRebate: { reason: 'Festival', from: to.toISOString(), to: from.toISOString() },
      });
      expect(bad.status).toBe(400);
    });

    it('rejects a leave that ends before it starts', async () => {
      const student = await login('student@onecampus.demo');
      const res = await student.post('/api/leaves').send({ leaveType: 'Home', reason: 'Trip home', fromDate: '2030-01-10', toDate: '2030-01-05', destination: 'Pune', parentContact: '9876543210' });
      expect(res.status).toBe(400);
    });
  });

  describe('faculty', () => {
    it('lists faculty with live availability', async () => {
      const res = await request(app).get('/api/faculty');
      expect(res.body.faculty.length).toBe(8);
      expect(res.body.faculty[0].availability.status).toBeTruthy();
      expect(res.body.faculty[0].password).toBeUndefined();
    });

    it('lets a faculty member override their status and handle appointments', async () => {
      const faculty = await login('faculty@onecampus.demo');
      const st = await faculty.put('/api/faculty/me/status').send({ status: 'In Meeting' });
      expect(st.body.availability.status).toBe('In Meeting');

      const appts = (await faculty.get('/api/faculty/appointments/mine')).body.appointments;
      const pending = appts.find((a: { status: string }) => a.status === 'pending');
      const res = await faculty.patch(`/api/faculty/appointments/${pending._id}`).send({ status: 'accepted' });
      expect(res.body.appointment.status).toBe('accepted');
    });

    it('blocks appointment requests in a slot where the faculty teaches', async () => {
      const me = await db.collections.users().findOne({ email: 'faculty@onecampus.demo' });
      const slot = await db.collections.slots().findOne({ facultyId: me!._id });
      const student = await login('student@onecampus.demo');
      const res = await student.post('/api/faculty/appointments').send({ facultyId: me!._id.toHexString(), day: slot!.day, period: slot!.period, reason: 'Project discussion' });
      expect(res.status).toBe(400);
    });
  });

  describe('placements', () => {
    it('computes statistics from past offers', async () => {
      const { stats } = (await request(app).get('/api/placements/stats')).body;
      expect(stats.latestYear).toBe(2025);
      expect(stats.offersThisYear).toBe(63);
      expect(stats.yearly).toHaveLength(4);
    });

    it('accepts a PDF resume once per drive', async () => {
      const drives = (await request(app).get('/api/placements/drives')).body.drives;
      const student = await login('student@onecampus.demo');
      const pdf = Buffer.from('%PDF-1.4\n%demo\n');
      const res = await student.post('/api/placements/apply').field('driveId', drives[0]._id).field('skills', 'React, Node.js').attach('resume', pdf, { filename: 'cv.pdf', contentType: 'application/pdf' });
      expect(res.status).toBe(201);
      await student.get(res.body.application.resumeUrl).expect(200);
      const again = await student.post('/api/placements/apply').field('driveId', drives[0]._id).field('skills', 'React');
      expect(again.status).toBe(409);
      // Other students cannot download someone else's resume
      const vendor = await login('canteen@onecampus.demo');
      await vendor.get(res.body.application.resumeUrl).expect(403);
    });

    it('imports drives from CSV and reports bad rows', async () => {
      const tpo = await login('tpo@onecampus.demo');
      const csv = 'company,role,package,deadline\nAcme,SDE,₹10 LPA,2099-01-01\nBad,,₹1 LPA,2099-01-01\n';
      const res = await tpo.post('/api/placements/import').send({ type: 'drives', csv });
      expect(res.body.inserted).toBe(1);
      expect(res.body.errors).toHaveLength(1);
    });
  });

  describe('admin', () => {
    it('detects room clashes when saving a timetable', async () => {
      const academic = await login('academic@onecampus.demo');
      const [a, b] = await db.collections.users().find({ role: 'faculty' }).limit(2).toArray();
      const taken = await db.collections.slots().findOne({ facultyId: a._id });
      const res = await academic.put('/api/admin/timetable').send({ facultyId: b._id.toHexString(), slots: [{ day: taken!.day, period: taken!.period, subject: 'X', location: taken!.location }] });
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/already taken/);
    });

    it('restricts the timetable editor to the Academic office', async () => {
      const hostel = await login('hostel@onecampus.demo');
      await hostel.get('/api/admin/overview').expect(200);
      const f = await db.collections.users().findOne({ role: 'faculty' });
      await hostel.get(`/api/admin/timetable/${f!._id}`).expect(403);
    });

    it('archives graduates instead of deleting them', async () => {
      const academic = await login('academic@onecampus.demo');
      await db.collections.users().updateOne({ email: 'student@onecampus.demo' }, { $set: { semester: 8 } });
      const res = await academic.post('/api/admin/promote').send({ department: 'CSE', semester: 8, confirm: true });
      expect(res.body.count).toBeGreaterThanOrEqual(1);
      expect(res.body.csv).toContain('Aarav Mehta');
      expect(await db.collections.users().findOne({ email: 'student@onecampus.demo' })).toMatchObject({ status: 'graduated' });
      await request(app).post('/api/auth/login').send({ email: 'student@onecampus.demo', password: seedMod.DEMO_PASSWORD }).expect(401);
    });
  });
});
