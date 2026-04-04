const { MongoClient } = require('mongodb');
const uri = "mongodb://localhost:27017/onecampus";
const client = new MongoClient(uri);

async function run() {
    try {
        await client.connect();
        const database = client.db('onecampus'); // Use correct case
        const timetable = database.collection('timetable_slots');
        
        const result = await timetable.deleteMany({});
        console.log(`Deleted ${result.deletedCount} timetable slots.`);
    } finally {
        await client.close();
    }
}
run().catch(console.dir);
