/**
 * Seeds a complete, fictional demo campus: one account per role, faculty with timetables,
 * two cafes with menus, sample orders, complaints, leaves, placement drives, alumni and offers.
 *
 *   npm run seed            # wipe + seed (refuses in production unless SEED_FORCE=1)
 *
 * All people in the demo data are made up.
 */
import { ObjectId } from 'mongodb';
import { connectDB, disconnectDB, getDB, collections } from '../db.js';
import { hashPassword } from '../lib/auth.js';
import { campusClock } from '../lib/time.js';
import { DAYS } from '../types.js';

export const DEMO_PASSWORD = 'onecampus123';

export const DEMO_ACCOUNTS = [
  { role: 'student', email: 'student@onecampus.demo', fullName: 'Aarav Mehta', idNumber: '123CS0042', department: 'CSE', branch: 'CSE', semester: 7, graduationYear: 2027, hostelName: 'Kalam Hostel', roomNo: 'K-214', phone: '9876500001', gender: 'Male' },
  { role: 'faculty', email: 'faculty@onecampus.demo', fullName: 'Dr. Meera Iyer', department: 'CSE', designation: 'Associate Professor', cabin: 'A-143', focusAreas: 'Machine Learning, Computer Vision' },
  { role: 'admin', email: 'hostel@onecampus.demo', fullName: 'Ravi Shankar', department: 'Hostel', position: 'Chief Warden' },
  { role: 'admin', email: 'academic@onecampus.demo', fullName: 'Dr. Lakshmi Rao', department: 'Academic', position: 'Dean, Academics' },
  { role: 'admin', email: 'mess@onecampus.demo', fullName: 'Suresh Kumar', department: 'Mess', position: 'Mess Supervisor' },
  { role: 'tpo', email: 'tpo@onecampus.demo', fullName: 'Anita Desai', department: 'Training & Placement', position: 'Placement Officer' },
  { role: 'cafe', email: 'canteen@onecampus.demo', fullName: 'Ramesh (Main Canteen)', cafeName: 'Main Canteen' },
  { role: 'cafe', email: 'nightcafe@onecampus.demo', fullName: 'Divya (Night Cafe)', cafeName: 'Night Cafe' },
] as const;

const FACULTY = [
  ['Dr. Arjun Nair', 'Professor', 'A-133', 'Distributed Systems, Cloud'],
  ['Dr. Kavya Reddy', 'Assistant Professor', 'A-135', 'Cryptography, Network Security'],
  ['Dr. Vikram Singh', 'Professor & HOD', 'A-136', 'Big Data, Databases'],
  ['Dr. Sneha Kulkarni', 'Assistant Professor', 'A-140', 'Natural Language Processing'],
  ['Dr. Rahul Verma', 'Associate Professor', 'B-173', 'Embedded Systems, IoT'],
  ['Dr. Priya Menon', 'Assistant Professor', 'B-177', 'Human-Computer Interaction'],
  ['Dr. Kiran Joshi', 'Associate Professor', 'B-179', 'Algorithms, Theory of Computation'],
] as const;

const PERIODS = [
  { period: 'P1', start_time: '09:00', end_time: '10:00' },
  { period: 'P2', start_time: '10:00', end_time: '11:00' },
  { period: 'P3', start_time: '11:15', end_time: '12:15' },
  { period: 'P4', start_time: '12:15', end_time: '13:15' },
  { period: 'P5', start_time: '14:00', end_time: '15:00' },
  { period: 'P6', start_time: '15:00', end_time: '16:00' },
  { period: 'P7', start_time: '16:00', end_time: '17:00' },
];

const SUBJECTS = ['Machine Learning', 'Operating Systems', 'Computer Networks', 'Compiler Design', 'Cloud Computing', 'Cryptography', 'DBMS', 'Deep Learning', 'IoT Systems', 'Algorithms', 'NLP', 'HCI'];
const ROOMS = ['CS101', 'CS102', 'CS201', 'CS202', 'LH-1', 'LH-2', 'LH-3'];
const LABS = ['LAB-01', 'LAB-02', 'LAB-03'];

const MENU: Record<string, [string, number, string, boolean, string][]> = {
  'Main Canteen': [
    ['Chicken Biryani', 140, 'Rice', false, '/assets/cafe/biryani.webp'],
    ['Veg Fried Rice', 90, 'Rice', true, '/assets/cafe/friedrice.webp'],
    ['Butter Chicken', 160, 'Curries', false, '/assets/cafe/butterchicken.webp'],
    ['Egg Burji', 60, 'Curries', false, '/assets/cafe/eggburji.webp'],
    ['Masala Dosa', 50, 'Tiffins', true, '/assets/cafe/dosa.svg'],
    ['Idli Vada', 40, 'Tiffins', true, '/assets/cafe/idli.svg'],
    ['Paneer Butter Masala', 130, 'Curries', true, '/assets/cafe/paneer.svg'],
    ['Filter Coffee', 20, 'Beverages', true, '/assets/cafe/coffee.svg'],
    ['Fresh Lime Soda', 30, 'Beverages', true, '/assets/cafe/lime.svg'],
  ],
  'Night Cafe': [
    ['Maggi Masala', 45, 'Snacks', true, '/assets/cafe/noodles.svg'],
    ['Cheese Sandwich', 60, 'Snacks', true, '/assets/cafe/sandwich.svg'],
    ['Chicken Burger', 110, 'Snacks', false, '/assets/cafe/burger.svg'],
    ['French Fries', 70, 'Snacks', true, '/assets/cafe/fries.svg'],
    ['Egg Fried Rice', 100, 'Rice', false, '/assets/cafe/friedrice.webp'],
    ['Cold Coffee', 60, 'Beverages', true, '/assets/cafe/coffee.svg'],
    ['Masala Chai', 15, 'Beverages', true, '/assets/cafe/chai.svg'],
    ['Chocolate Shake', 80, 'Beverages', true, '/assets/cafe/shake.svg'],
  ],
};

// Small deterministic PRNG so every seed produces the same demo.
let state = 42;
const rand = () => ((state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];

const FIRST = ['Aditya', 'Ishita', 'Rohan', 'Ananya', 'Karthik', 'Diya', 'Nikhil', 'Pooja', 'Sai', 'Tanvi', 'Harsha', 'Neha', 'Varun', 'Riya', 'Manoj', 'Keerthi', 'Arjun', 'Bhavya'];
const LAST = ['Sharma', 'Reddy', 'Patel', 'Iyer', 'Gupta', 'Naidu', 'Das', 'Rao', 'Kapoor', 'Pillai', 'Varma', 'Bose'];
const BRANCHES = ['CSE', 'ECE', 'ME', 'AI&DS'];
const COMPANIES: [string, number, number][] = [
  ['Google', 28, 45], ['Microsoft', 25, 44], ['Amazon', 22, 40], ['Atlassian', 30, 48], ['Flipkart', 18, 32], ['Adobe', 20, 36],
  ['Oracle', 14, 22], ['Deloitte', 8, 12], ['TCS Digital', 7, 9], ['Infosys', 4, 7], ['Zoho', 8, 14], ['Qualcomm', 16, 28], ['Texas Instruments', 15, 24], ['Bosch', 7, 12],
];

/**
 * Makes sure every demo login works, without touching anything else in the database.
 * Used at startup in DEMO_MODE when the database already has data (so a full seed would wipe it).
 * Returns the emails it had to create.
 */
export async function ensureDemoAccounts() {
  const now = new Date();
  const password = await hashPassword(DEMO_PASSWORD);
  const created: string[] = [];
  for (const a of DEMO_ACCOUNTS) {
    const res = await collections.users().updateOne(
      { email: a.email },
      { $setOnInsert: { ...a, password, favorites: [], savedLocations: [], status: 'active', createdAt: now, updatedAt: now } as never },
      { upsert: true },
    );
    if (res.upsertedCount) created.push(a.email);
  }
  return created;
}

export async function seed() {
  const db = getDB();
  const now = new Date();
  const clock = campusClock(now);
  const addDays = (n: number) => new Date(now.getTime() + n * 86400000);
  const isoDay = (n: number) => new Date(new Date(clock.date).getTime() + n * 86400000).toISOString().slice(0, 10);

  for (const name of ['users', 'menus', 'orders', 'complaints', 'leaves', 'placements', 'applications', 'alumni', 'past_offers', 'period_schedule', 'timetable_slots', 'personal_blocks', 'appointments', 'counters', 'files.files', 'files.chunks']) {
    await db.collection(name).deleteMany({});
  }

  const password = await hashPassword(DEMO_PASSWORD);
  const base = { password, favorites: [], savedLocations: [], status: 'active', createdAt: now, updatedAt: now };

  // Accounts
  const demo = await Promise.all(DEMO_ACCOUNTS.map(async (a) => ({ ...a, _id: (await collections.users().insertOne({ ...base, ...a } as never)).insertedId })));
  const byEmail = (e: string) => demo.find((d) => d.email === e)!._id;
  const student = byEmail('student@onecampus.demo');
  const facultyDemo = byEmail('faculty@onecampus.demo');

  const facultyIds = [facultyDemo];
  for (const [fullName, designation, cabin, focusAreas] of FACULTY) {
    const email = fullName.toLowerCase().replace('dr. ', '').replace(/[^a-z]+/g, '.') + '@onecampus.demo';
    const { insertedId } = await collections.users().insertOne({ ...base, role: 'faculty', fullName, email, department: 'CSE', designation, cabin, focusAreas } as never);
    facultyIds.push(insertedId);
  }

  const students: ObjectId[] = [student];
  for (let i = 0; i < 24; i++) {
    const fullName = `${pick(FIRST)} ${pick(LAST)}`;
    const branch = pick(BRANCHES);
    const semester = 1 + Math.floor(rand() * 8);
    const { insertedId } = await collections.users().insertOne({
      ...base,
      role: 'student',
      fullName,
      email: `student${i + 1}@onecampus.demo`,
      idNumber: `12${String(4 - Math.ceil(semester / 2)).padStart(1, '0')}${branch.slice(0, 2).toUpperCase()}${String(100 + i)}`,
      department: branch,
      branch,
      semester,
      graduationYear: 2026 + Math.ceil((8 - semester) / 2),
      hostelName: pick(['Kalam Hostel', 'Raman Hostel', 'Gargi Hostel']),
      roomNo: `${pick(['K', 'R', 'G'])}-${100 + Math.floor(rand() * 300)}`,
    } as never);
    students.push(insertedId);
  }

  // Timetables: each faculty teaches ~9 slots a week without room clashes.
  await collections.periods().insertMany(PERIODS as never[]);
  const taken = new Set<string>();
  for (const facultyId of facultyIds) {
    const own = new Set<string>();
    const subjects = [pick(SUBJECTS), pick(SUBJECTS)];
    let placed = 0;
    while (placed < 9) {
      const day = pick(DAYS.slice(0, 5));
      const period = pick(PERIODS).period;
      const lab = rand() < 0.25;
      const location = lab ? pick(LABS) : pick(ROOMS);
      if (own.has(`${day}${period}`) || taken.has(`${day}${period}${location}`)) continue;
      own.add(`${day}${period}`);
      taken.add(`${day}${period}${location}`);
      await collections.slots().insertOne({ facultyId, day, period, subject: pick(subjects) + (lab ? ' Lab' : ''), type: lab ? 'lab' : 'class', location, updatedAt: now } as never);
      placed++;
    }
  }
  await collections.personalBlocks().insertOne({ facultyId: facultyIds[1], day: 'Wed', start: '15:00', end: '17:00', reason: 'Research review', createdAt: now } as never);
  await collections.appointments().insertMany([
    { facultyId: facultyDemo, studentId: student, studentName: 'Aarav Mehta', studentRoll: '123CS0042', day: 'Thu', period: 'P6', reason: 'Discuss final-year project scope', status: 'pending', requestedAt: addDays(-1), updatedAt: addDays(-1) },
    { facultyId: facultyIds[2], studentId: student, studentName: 'Aarav Mehta', studentRoll: '123CS0042', day: 'Tue', period: 'P5', reason: 'Doubt in cryptography assignment', status: 'accepted', facultyNote: 'Come to my cabin', requestedAt: addDays(-3), updatedAt: addDays(-2) },
  ] as never[]);

  // Cafes
  const itemIds: Record<string, { _id: ObjectId; name: string; price: number }[]> = {};
  for (const [cafeName, items] of Object.entries(MENU)) {
    itemIds[cafeName] = [];
    for (const [name, price, category, veg, image] of items) {
      const ratings = Array.from({ length: 2 + Math.floor(rand() * 5) }, () => ({ userId: pick(students), rating: 3 + Math.floor(rand() * 3), comment: pick(['Tasty!', 'Good portion', 'Could be hotter', 'Loved it', '']), date: addDays(-Math.floor(rand() * 20)) }));
      const avg = ratings.reduce((s, r) => s + r.rating, 0) / ratings.length;
      const { insertedId } = await collections.menus().insertOne({ name, price, category, veg, image, cafeName, available: true, ratings, averageRating: Number(avg.toFixed(2)), totalRatings: ratings.length, createdAt: now } as never);
      itemIds[cafeName].push({ _id: insertedId, name, price });
    }
  }
  const statuses = ['Delivered', 'Delivered', 'Delivered', 'Ready', 'Preparing', 'Pending'] as const;
  for (let i = 0; i < 18; i++) {
    const cafeName = i % 3 === 0 ? 'Night Cafe' : 'Main Canteen';
    const lines = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => {
      const it = pick(itemIds[cafeName]);
      return { itemId: it._id, name: it.name, price: it.price, qty: 1 + Math.floor(rand() * 2) };
    });
    const sid = i < 4 ? student : pick(students);
    const createdAt = new Date(now.getTime() - (i < 6 ? i * 600000 : i * 86400000 * 0.7));
    await collections.orders().insertOne({ studentId: sid, studentName: sid.equals(student) ? 'Aarav Mehta' : 'Student', items: lines, total: lines.reduce((s, l) => s + l.qty * l.price, 0), cafeName, status: i < 6 ? statuses[5 - (i % 6)] : 'Delivered', paymentMethod: rand() < 0.5 ? 'upi' : 'cash', location: 'Kalam Hostel, K-214', createdAt, updatedAt: createdAt } as never);
  }

  // Complaints & leaves
  const complaints = [
    ['Wi-Fi drops every evening in K block', 'Internet', 'Hostel', 'In Progress', 'Router replacement scheduled for Friday.'],
    ['Water cooler not working on 2nd floor', 'Maintenance', 'Hostel', 'Pending', ''],
    ['Dinner served cold last two days', 'Food Quality', 'Mess', 'Resolved', 'Spoke to the kitchen team; hot counters are fixed.'],
    ['Projector in LH-2 is flickering', 'Classroom', 'Academic', 'Pending', ''],
  ] as const;
  for (const [i, [title, category, assignedTo, status, adminResponse]] of complaints.entries()) {
    await collections.complaints().insertOne({ code: `CMP-${1001 + i}`, studentId: i % 2 ? pick(students) : student, studentName: i % 2 ? 'Student' : 'Aarav Mehta', requesterRole: 'student', title, category, description: `${title}. Please look into this at the earliest.`, assignedTo, status, adminResponse, createdAt: addDays(-6 + i), updatedAt: addDays(-5 + i) } as never);
  }
  await collections.counters().insertOne({ _id: 'complaint', seq: 1 + complaints.length });
  await collections.leaves().insertMany([
    { userId: student, studentName: 'Aarav Mehta', idNumber: '123CS0042', hostelName: 'Kalam Hostel', roomNo: 'K-214', leaveType: 'Home', reason: 'Sister’s wedding', fromDate: addDays(-20), toDate: addDays(-16), destination: 'Hyderabad', parentContact: '9876500011', status: 'Returned', actualReturnDate: addDays(-16), createdAt: addDays(-25), updatedAt: addDays(-16) },
    { userId: student, studentName: 'Aarav Mehta', idNumber: '123CS0042', hostelName: 'Kalam Hostel', roomNo: 'K-214', leaveType: 'Outing', reason: 'Visiting the city for project hardware', fromDate: addDays(3), toDate: addDays(3), destination: 'Kurnool city', parentContact: '9876500011', status: 'Pending', createdAt: addDays(-1), updatedAt: addDays(-1) },
    { userId: students[3], studentName: 'Ishita Rao', idNumber: '122EC0107', hostelName: 'Gargi Hostel', roomNo: 'G-118', leaveType: 'Medical', reason: 'Doctor appointment and rest', fromDate: addDays(1), toDate: addDays(4), destination: 'Bengaluru', parentContact: '9876500033', status: 'Pending', createdAt: now, updatedAt: now },
  ] as never[]);

  // Placements
  const drives = [
    ['Atlassian', 'Software Engineer – New Grad', '₹48 LPA', 9, 'Bengaluru', 'CSE / AI&DS, CGPA ≥ 7.5'],
    ['Qualcomm', 'Embedded Software Engineer', '₹26 LPA', 14, 'Hyderabad', 'CSE / ECE, CGPA ≥ 7.0'],
    ['Zoho', 'Member Technical Staff', '₹12 LPA', 5, 'Chennai', 'All branches'],
    ['Bosch', 'Graduate Engineer Trainee', '₹9 LPA', 21, 'Coimbatore', 'ME / ECE'],
  ] as const;
  for (const [company, role, pkg, days, location, eligibility] of drives) {
    await collections.drives().insertOne({ company, role, package: pkg, deadline: isoDay(days), location, eligibility, description: `${company} is hiring for ${role}. Online assessment followed by two technical rounds and an HR round.`, createdAt: now } as never);
  }
  await collections.alumni().insertMany([
    { name: 'Rahul Sharma', batch: '2022', company: 'Google', position: 'Software Engineer II', createdAt: now },
    { name: 'Sneha Pillai', batch: '2021', company: 'Microsoft', position: 'Program Manager', createdAt: now },
    { name: 'Karthik Naidu', batch: '2023', company: 'Qualcomm', position: 'Embedded Engineer', createdAt: now },
    { name: 'Ananya Das', batch: '2020', company: 'Atlassian', position: 'Senior Engineer', createdAt: now },
  ] as never[]);
  const offers = [];
  for (const [year, count] of [[2022, 38], [2023, 46], [2024, 55], [2025, 63]] as const) {
    for (let i = 0; i < count; i++) {
      const [company, lo, hi] = pick(COMPANIES);
      const pkg = Math.round((lo + rand() * (hi - lo)) * 10) / 10;
      offers.push({ name: `${pick(FIRST)} ${pick(LAST)}`, company, branch: pick(BRANCHES), year, package: `₹${pkg} LPA`, packageNum: pkg, createdAt: now });
    }
  }
  await collections.pastOffers().insertMany(offers as never[]);

  return { users: await collections.users().countDocuments(), offers: offers.length };
}

const isMain = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isMain) {
  if (process.env.NODE_ENV === 'production' && process.env.SEED_FORCE !== '1') {
    console.error('Refusing to wipe a production database. Set SEED_FORCE=1 to seed the demo anyway.');
    process.exit(1);
  }
  connectDB()
    .then(seed)
    .then((r) => console.log(`Seeded demo campus: ${r.users} users, ${r.offers} past offers. Password for every demo account: ${DEMO_PASSWORD}`))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(disconnectDB);
}
