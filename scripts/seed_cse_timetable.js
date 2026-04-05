/**
 * seed_cse_timetable.js
 * Seeds a professional CSE timetable into MongoDB for all CSE faculty.
 * Usage: node scripts/seed_cse_timetable.js
 *
 * This script:
 *  1. Re-seeds period_schedule with the canonical field names (period, start_time, end_time)
 *  2. Looks up each faculty by email in the `users` collection
 *  3. Inserts timetable_slots for each CSE faculty member
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { connectDB, collections } = require('../src/config/db');

// ── Period Schedule ─────────────────────────────────────────────────────────
const periods = [
    { period: 'P1',        start_time: '09:00', end_time: '10:00' },
    { period: 'P2',        start_time: '10:00', end_time: '11:00' },
    { period: 'P3',        start_time: '11:15', end_time: '12:15' },
    { period: 'P4',        start_time: '12:15', end_time: '13:15' },
    { period: 'Afternoon', start_time: '14:00', end_time: '17:00' },
];

// ── Timetable Data per Faculty (keyed by email) ──────────────────────────────
const timetableData = {

    // ── Dr. K. Sathya Babu ──────────────────────────────────────────────────
    'ksb@iiitk.ac.in': [
        { day: 'Mon', period: 'P1',        subject: 'Artificial Intelligence',  type: 'class', location: 'CS101', time: '09:00 - 10:00' },
        { day: 'Mon', period: 'P3',        subject: 'AI Lab',                   type: 'lab',   location: 'LAB-01', time: '11:15 - 12:15' },
        { day: 'Tue', period: 'P2',        subject: 'Mini Project',             type: 'class', location: 'CS101', time: '10:00 - 11:00' },
        { day: 'Tue', period: 'Afternoon', subject: 'Seminar',                  type: 'class', location: 'CS101', time: '14:00 - 15:00' },
        { day: 'Wed', period: 'P1',        subject: 'Artificial Intelligence',  type: 'class', location: 'CS101', time: '09:00 - 10:00' },
        { day: 'Wed', period: 'P4',        subject: 'AI Lab',                   type: 'lab',   location: 'LAB-01', time: '12:15 - 13:15' },
        { day: 'Thu', period: 'P2',        subject: 'Mini Project',             type: 'class', location: 'CS101', time: '10:00 - 11:00' },
        { day: 'Thu', period: 'P3',        subject: 'Seminar',                  type: 'class', location: 'CS101', time: '11:15 - 12:15' },
        { day: 'Fri', period: 'P1',        subject: 'Artificial Intelligence',  type: 'class', location: 'CS101', time: '09:00 - 10:00' },
        { day: 'Fri', period: 'Afternoon', subject: 'AI Lab',                   type: 'lab',   location: 'LAB-01', time: '14:00 - 16:00' },
    ],

    // ── Dr. Naresh Babu Muppalaneni ─────────────────────────────────────────
    'nareshbabu@iiitk.ac.in': [
        { day: 'Mon', period: 'P2',        subject: 'Machine Learning',         type: 'class', location: 'CS102', time: '10:00 - 11:00' },
        { day: 'Mon', period: 'Afternoon', subject: 'HPC Lab',                  type: 'lab',   location: 'LAB-01', time: '14:00 - 16:00' },
        { day: 'Tue', period: 'P1',        subject: 'Cryptography',             type: 'class', location: 'CS102', time: '09:00 - 10:00' },
        { day: 'Tue', period: 'P3',        subject: 'Machine Learning',         type: 'class', location: 'CS102', time: '11:15 - 12:15' },
        { day: 'Wed', period: 'P2',        subject: 'Cryptography',             type: 'class', location: 'CS102', time: '10:00 - 11:00' },
        { day: 'Thu', period: 'P1',        subject: 'Machine Learning',         type: 'class', location: 'CS102', time: '09:00 - 10:00' },
        { day: 'Thu', period: 'Afternoon', subject: 'HPC Lab',                  type: 'lab',   location: 'LAB-01', time: '14:00 - 16:00' },
        { day: 'Fri', period: 'P3',        subject: 'Cryptography',             type: 'class', location: 'CS102', time: '11:15 - 12:15' },
        { day: 'Sat', period: 'P1',        subject: 'Bioinformatics',           type: 'class', location: 'CS201', time: '09:00 - 10:00' },
    ],

    // ── Dr. N. Srinivas Naik (HOD) ──────────────────────────────────────────
    'srinu@iiitk.ac.in': [
        { day: 'Mon', period: 'P3',        subject: 'Big Data Analytics',       type: 'class', location: 'CS201', time: '11:15 - 12:15' },
        { day: 'Tue', period: 'P4',        subject: 'Cloud Computing',          type: 'class', location: 'CS201', time: '12:15 - 13:15' },
        { day: 'Wed', period: 'P3',        subject: 'Deep Learning',            type: 'class', location: 'CS201', time: '11:15 - 12:15' },
        { day: 'Thu', period: 'P2',        subject: 'Big Data Analytics',       type: 'class', location: 'CS201', time: '10:00 - 11:00' },
        { day: 'Fri', period: 'P2',        subject: 'Cloud Computing',          type: 'class', location: 'CS201', time: '10:00 - 11:00' },
        { day: 'Fri', period: 'Afternoon', subject: 'ML Project Review',        type: 'class', location: 'CS201', time: '14:00 - 15:30' },
        { day: 'Sat', period: 'P2',        subject: 'Image Processing',         type: 'class', location: 'CS201', time: '10:00 - 11:00' },
    ],

    // ── Dr. K. Nagaraju ─────────────────────────────────────────────────────
    'knagaraju@iiitk.ac.in': [
        { day: 'Mon', period: 'P4',        subject: 'Theory of Computation',    type: 'class', location: 'CS202', time: '12:15 - 13:15' },
        { day: 'Tue', period: 'P1',        subject: 'Automata Theory',          type: 'class', location: 'CS202', time: '09:00 - 10:00' },
        { day: 'Tue', period: 'P3',        subject: 'Theory of Computation',    type: 'class', location: 'CS202', time: '11:15 - 12:15' },
        { day: 'Wed', period: 'P4',        subject: 'Machine Learning',         type: 'class', location: 'CS202', time: '12:15 - 13:15' },
        { day: 'Thu', period: 'P4',        subject: 'Automata Theory',          type: 'class', location: 'CS202', time: '12:15 - 13:15' },
        { day: 'Fri', period: 'P4',        subject: 'Deep Learning',            type: 'class', location: 'CS202', time: '12:15 - 13:15' },
        { day: 'Sat', period: 'P3',        subject: 'Theory of Computation',    type: 'class', location: 'CS202', time: '11:15 - 12:15' },
    ],

    // ── Dr. Anil Kumar R ───────────────────────────────────────────────────
    'anilkumar.r@iiitk.ac.in': [
        { day: 'Mon', period: 'P1',        subject: 'Computer Networks',        type: 'class', location: 'CS101', time: '09:00 - 10:00' },
        { day: 'Tue', period: 'P2',        subject: 'IoT & Edge Computing',     type: 'class', location: 'CS101', time: '10:00 - 11:00' },
        { day: 'Wed', period: 'P1',        subject: 'SDN & NFV',                type: 'class', location: 'CS101', time: '09:00 - 10:00' },
        { day: 'Thu', period: 'P3',        subject: 'Computer Networks',        type: 'class', location: 'CS101', time: '11:15 - 12:15' },
        { day: 'Fri', period: 'P2',        subject: 'IoT & Edge Computing',     type: 'class', location: 'CS101', time: '10:00 - 11:00' },
        { day: 'Sat', period: 'P1',        subject: 'Wireless Networks',        type: 'class', location: 'CS101', time: '09:00 - 10:00' },
    ],

    // ── Dr. Shounak Chakraborty ─────────────────────────────────────────────
    'shounak@iiitk.ac.in': [
        { day: 'Mon', period: 'P2',        subject: 'Pattern Recognition',      type: 'class', location: 'CS202', time: '10:00 - 11:00' },
        { day: 'Tue', period: 'P4',        subject: 'Image Processing',         type: 'class', location: 'CS202', time: '12:15 - 13:15' },
        { day: 'Wed', period: 'P2',        subject: 'Remote Sensing',           type: 'class', location: 'CS202', time: '10:00 - 11:00' },
        { day: 'Thu', period: 'P1',        subject: 'Neural Networks',          type: 'class', location: 'CS202', time: '09:00 - 10:00' },
        { day: 'Fri', period: 'P3',        subject: 'Pattern Recognition',      type: 'class', location: 'CS202', time: '11:15 - 12:15' },
        { day: 'Sat', period: 'P4',        subject: 'Image Processing Lab',     type: 'lab',   location: 'LAB-01', time: '12:15 - 13:15' },
    ],
};

// ────────────────────────────────────────────────────────────────────────────
async function seed() {
    try {
        await connectDB();
        const db = collections;

        // 1. Re-seed period_schedule with canonical field names
        console.log('\n📅 Seeding period_schedule...');
        await db.period_schedule().deleteMany({});
        await db.period_schedule().insertMany(periods);
        console.log(`   ✅ ${periods.length} periods inserted (period, start_time, end_time)`);

        // 2. Clear existing CSE timetable slots
        console.log('\n🧹 Clearing existing CSE timetable slots...');
        const cseFacultyEmails = Object.keys(timetableData);

        // Find faculty IDs by email
        const facultyDocs = await db.users().find({ email: { $in: cseFacultyEmails } }).toArray();
        const emailToId = {};
        facultyDocs.forEach(f => {
            emailToId[f.email] = f._id;
        });

        // Remove existing slots for these faculty
        if (Object.keys(emailToId).length > 0) {
            const idList = Object.values(emailToId);
            const { deletedCount } = await db.timetable().deleteMany({ facultyId: { $in: idList } });
            console.log(`   🗑️  Deleted ${deletedCount} existing slots`);
        }

        // 3. Insert timetable slots for each faculty
        console.log('\n📋 Seeding CSE timetable slots...');
        let totalInserted = 0;

        for (const email of cseFacultyEmails) {
            const facultyId = emailToId[email];
            if (!facultyId) {
                console.log(`   ⚠️  Faculty not found in DB: ${email} — run seed_faculty.js first!`);
                continue;
            }

            const slots = timetableData[email].map(s => ({
                facultyId,
                day: s.day,
                period: s.period,
                subject: s.subject,
                type: s.type,
                location: s.location,
                time: s.time,
                updatedAt: new Date()
            }));

            await db.timetable().insertMany(slots);
            // Get faculty name for display
            const fac = facultyDocs.find(f => f.email === email);
            console.log(`   ✅ ${fac ? fac.fullName : email}: ${slots.length} slots inserted`);
            totalInserted += slots.length;
        }

        console.log(`\n🎉 Done! Total: ${totalInserted} timetable slots seeded for ${Object.keys(emailToId).length}/${cseFacultyEmails.length} CSE faculty.`);
        if (Object.keys(emailToId).length < cseFacultyEmails.length) {
            console.log('   💡 Tip: Run "node src/scripts/seed_faculty.js" first to populate all faculty records.');
        }
        process.exit(0);
    } catch (err) {
        console.error('❌ Seed error:', err.message);
        process.exit(1);
    }
}

seed();
