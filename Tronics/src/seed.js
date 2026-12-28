/**
 * Seeds MongoDB with the initial sessions from src/data/sessions.json.
 * Seeding only happens when the "sessions" collection is empty, so it is safe to run on every start.
 * @author: Rohtash Lakra
 */
const { MongoClient } = require('mongodb');
const debug = require('debug')('Tronics:seed');
const config = require('./config');

// name of the collection that stores the sessions
const SESSIONS_COLLECTION = 'sessions';


/**
 * Insert the sessions into the database when the sessions collection is empty.
 * @param db a MongoDB database
 * @param sessions the sessions to insert (default: src/data/sessions.json)
 * @returns {{seeded: boolean, inserted: number}}
 */
async function seedSessions(db, sessions) {
    const collection = db.collection(SESSIONS_COLLECTION);

    // anything in the collection means it was already seeded (or populated by hand)
    const existing = await collection.findOne({}, { projection: { _id: 1 } });
    if (existing) {
        debug('Sessions already exist, skipping seed.');
        return { seeded: false, inserted: 0 };
    }

    // loaded here (not at the top) so a missing file is reported as a seeding error instead of crashing the app
    const data = sessions || require('./data/sessions.json');
    // insert copies so the cached JSON module is not modified with generated _id values
    const result = await collection.insertMany(data.map((session) => ({ ...session })));
    debug(`Seeded ${result.insertedCount} sessions.`);
    return { seeded: true, inserted: result.insertedCount };
}


/**
 * Connect to MongoDB using the .env settings and seed the sessions if needed.
 * @returns {{seeded: boolean, inserted: number, database: string}}
 */
async function seedDatabase() {
    if (!config.mongoUri) {
        throw new Error('MONGODB_URI is not set (see .env.sample)');
    }

    // fail fast when MongoDB is not reachable instead of waiting for the 30s default
    const client = new MongoClient(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
    try {
        await client.connect();
        const result = await seedSessions(client.db(config.mongoDbName));
        return { ...result, database: config.mongoDbName };
    } finally {
        await client.close();
    }
}


module.exports = { seedSessions, seedDatabase };
