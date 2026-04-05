/**
 * assign_cabins.js
 * Assigns cabin numbers to all faculty in MongoDB.
 *
 * Convention (matching the phone extension data from Faculty Details.txt):
 *   CSE  → A-<extension>   e.g. A-143
 *   ECE  → B-<extension>   e.g. B-173
 *   MECH → C-<extension>   e.g. C-203
 *   DOS  → D-<extension>   e.g. D-235
 *
 * Usage: node scripts/assign_cabins.js
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { connectDB, collections } = require('../src/config/db');

// All 26 faculty with their cabin assignment (derived from phone extensions in legacy data)
const cabinMap = [
    // ── CSE (Block A) ─────────────────────────────────────────────────────────
    { email: 'ksb@iiitk.ac.in',           cabin: 'A-143' },
    { email: 'nareshbabu@iiitk.ac.in',    cabin: 'A-133' },
    { email: 'srinu@iiitk.ac.in',         cabin: 'A-135' },
    { email: 'knagaraju@iiitk.ac.in',     cabin: 'A-136' },
    { email: 'anilkumar.r@iiitk.ac.in',   cabin: 'A-140' },
    { email: 'shounak@iiitk.ac.in',       cabin: 'A-132' },

    // ── ECE (Block B) ─────────────────────────────────────────────────────────
    { email: 'krishnanaik@iiitk.ac.in',   cabin: 'B-173' },
    { email: 'p.rangababu@iiitk.ac.in',   cabin: 'B-177' },
    { email: 'asan@iiitk.ac.in',          cabin: 'B-179' },
    { email: 'eswaramoorthykv@iiitk.ac.in', cabin: 'B-174' },
    { email: 'vsp@iiitk.ac.in',           cabin: 'B-178' },
    { email: 'yaswanthkngb@iiitk.ac.in',  cabin: 'B-181' },

    // ── MECH (Block C) ────────────────────────────────────────────────────────
    { email: 'krishnaiah@iiitk.ac.in',    cabin: 'C-203' },
    { email: 'muvvala@iiitk.ac.in',       cabin: 'C-205' },
    { email: 'smp@iiitk.ac.in',           cabin: 'C-204' },
    { email: 'akhtar@iiitk.ac.in',        cabin: 'C-206' },
    { email: 'vipindas@iiitk.ac.in',      cabin: 'C-209' },
    { email: 'ravikumarr103@iiitk.ac.in', cabin: 'C-208' },
    { email: 'seetharam@iiitk.ac.in',     cabin: 'C-215' },

    // ── DOS (Block D) ─────────────────────────────────────────────────────────
    { email: 'dmurali@iiitk.ac.in',       cabin: 'D-235' },
    { email: 'drreddy@iiitk.ac.in',       cabin: 'D-241' },
    { email: 'ravinder@iiitk.ac.in',      cabin: 'D-237' },
    { email: 'pandiyarajan@iiitk.ac.in',  cabin: 'D-233' },
    { email: 'prakash.madduri@iiitk.ac.in', cabin: 'D-232' },
    { email: 'anirban@iiitk.ac.in',       cabin: 'D-234' },
    { email: 'mspandey@iiitk.ac.in',      cabin: 'D-236' },
];

async function assignCabins() {
    try {
        await connectDB();
        const users = collections.users();

        console.log('\n🏢 Assigning cabin numbers to all faculty...\n');

        let updated = 0;
        let notFound = 0;

        for (const { email, cabin } of cabinMap) {
            const result = await users.updateOne(
                { email: email.toLowerCase() },
                { $set: { cabin, updatedAt: new Date() } }
            );

            if (result.matchedCount === 0) {
                console.log(`   ⚠️  Not found in DB: ${email}`);
                notFound++;
            } else {
                console.log(`   ✅  ${email.padEnd(35)} → ${cabin}`);
                updated++;
            }
        }

        console.log(`\n📊 Summary:`);
        console.log(`   Updated : ${updated} faculty`);
        console.log(`   Not found: ${notFound} (run seed_faculty.js first if > 0)`);
        console.log('\n🎉 Done! Cabin numbers are now live in MongoDB.\n');

        process.exit(0);
    } catch (err) {
        console.error('❌ Error:', err.message);
        process.exit(1);
    }
}

assignCabins();
