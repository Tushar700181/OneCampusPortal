import { GridFSBucket, MongoClient, type Db, type Document } from 'mongodb';
import { env } from './config/env.js';
import type {
  AlumniDoc,
  ApplicationDoc,
  AppointmentDoc,
  ComplaintDoc,
  DriveDoc,
  LeaveDoc,
  MenuItemDoc,
  OrderDoc,
  PastOfferDoc,
  PeriodDoc,
  PersonalBlockDoc,
  SlotDoc,
  UserDoc,
} from './types.js';

let client: MongoClient | null = null;
let db: Db | null = null;

export async function connectDB(uri = env.MONGO_URI): Promise<Db> {
  if (db) return db;
  client = new MongoClient(uri);
  await client.connect();
  db = client.db();
  await ensureIndexes(db);
  return db;
}

export async function disconnectDB() {
  await client?.close();
  client = null;
  db = null;
}

export function getDB(): Db {
  if (!db) throw new Error('Database not connected');
  return db;
}

const col = <T extends Document>(name: string) => () => getDB().collection<T>(name);

export const collections = {
  users: col<UserDoc>('users'),
  menus: col<MenuItemDoc>('menus'),
  orders: col<OrderDoc>('orders'),
  complaints: col<ComplaintDoc>('complaints'),
  leaves: col<LeaveDoc>('leaves'),
  drives: col<DriveDoc>('placements'),
  applications: col<ApplicationDoc>('applications'),
  alumni: col<AlumniDoc>('alumni'),
  pastOffers: col<PastOfferDoc>('past_offers'),
  periods: col<PeriodDoc>('period_schedule'),
  slots: col<SlotDoc>('timetable_slots'),
  personalBlocks: col<PersonalBlockDoc>('personal_blocks'),
  appointments: col<AppointmentDoc>('appointments'),
  counters: col<{ _id: string; seq: number }>('counters'),
};

export const files = () => new GridFSBucket(getDB(), { bucketName: 'files' });

/** Atomic sequence, used for human-friendly ids like CMP-1001. */
export async function nextSequence(name: string): Promise<number> {
  const res = await collections
    .counters()
    .findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
  return res!.seq;
}

async function ensureIndexes(d: Db) {
  await Promise.all([
    d.collection('users').createIndex({ email: 1 }, { unique: true }),
    d.collection('users').createIndex({ idNumber: 1 }, { unique: true, sparse: true }),
    d.collection('users').createIndex({ role: 1 }),
    d.collection('menus').createIndex({ cafeName: 1 }),
    d.collection('orders').createIndex({ studentId: 1, createdAt: -1 }),
    d.collection('orders').createIndex({ cafeName: 1, createdAt: -1 }),
    d.collection('complaints').createIndex({ code: 1 }, { unique: true }),
    d.collection('complaints').createIndex({ assignedTo: 1, createdAt: -1 }),
    d.collection('leaves').createIndex({ userId: 1, createdAt: -1 }),
    d.collection('applications').createIndex({ userId: 1, driveId: 1 }, { unique: true }),
    d.collection('timetable_slots').createIndex({ facultyId: 1, day: 1, period: 1 }, { unique: true }),
    d.collection('timetable_slots').createIndex({ day: 1, period: 1, location: 1 }),
    d.collection('appointments').createIndex({ facultyId: 1, requestedAt: -1 }),
  ]);
}
