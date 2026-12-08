import { describe, expect, it } from 'vitest';
import { parseCsv, toCsv } from '../src/lib/csv.js';
import { campusClock, toMinutes } from '../src/lib/time.js';
import { publicUser, signToken, verifyToken } from '../src/lib/auth.js';
import { ObjectId } from 'mongodb';

describe('csv', () => {
  it('parses quoted fields with commas and escaped quotes', () => {
    const rows = parseCsv('company,role,package\r\n"Acme, Inc","SDE ""I""",₹12 LPA\n\nGlobex,Analyst,₹8 LPA\n');
    expect(rows).toEqual([
      { company: 'Acme, Inc', role: 'SDE "I"', package: '₹12 LPA' },
      { company: 'Globex', role: 'Analyst', package: '₹8 LPA' },
    ]);
  });
  it('round-trips through toCsv', () => {
    const rows = [{ name: 'A "B"', n: '1,2' }];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
  it('returns nothing for a header-only file', () => {
    expect(parseCsv('a,b\n')).toEqual([]);
  });
});

describe('campus clock', () => {
  it('converts UTC to IST', () => {
    const c = campusClock(new Date('2026-01-05T04:00:00Z')); // Monday 09:30 IST
    expect(c).toMatchObject({ day: 'Mon', hhmm: '09:30', minutes: 570, date: '2026-01-05' });
  });
  it('rolls over midnight', () => {
    expect(campusClock(new Date('2026-01-04T20:00:00Z')).day).toBe('Mon'); // Sun 20:00 UTC = Mon 01:30 IST
  });
  it('parses HH:MM', () => expect(toMinutes('14:05')).toBe(845));
});

describe('session tokens', () => {
  it('signs and verifies', () => {
    const _id = new ObjectId();
    const payload = verifyToken(signToken({ _id, role: 'student' }));
    expect(payload).toMatchObject({ sub: _id.toHexString(), role: 'student' });
  });
  it('rejects a tampered token', () => {
    const t = signToken({ _id: new ObjectId(), role: 'student' });
    const [h, , s] = t.split('.');
    const forged = Buffer.from(JSON.stringify({ sub: new ObjectId().toHexString(), role: 'admin' })).toString('base64url');
    expect(() => verifyToken(`${h}.${forged}.${s}`)).toThrow();
  });
  it('never exposes the password hash', () => {
    const u = publicUser({ _id: new ObjectId(), fullName: 'X', email: 'x@y.z', role: 'student', password: 'hash', createdAt: new Date(), updatedAt: new Date() });
    expect(u).not.toHaveProperty('password');
  });
});
