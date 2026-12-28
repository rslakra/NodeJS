/**
 * Shared MongoDB connection for the app.
 * The client connects on first use and is reused for every later request.
 * @author: Rohtash Lakra
 */
const { MongoClient } = require('mongodb');
const debug = require('debug')('Tronics:db');
const config = require('./config');

let clientPromise = null;


/**
 * @returns the app's database (config.mongoDbName); connects the first time it is called
 */
async function getDb() {
    if (!config.mongoUri) {
        throw new Error('MONGODB_URI is not set (see .env.sample)');
    }

    if (!clientPromise) {
        // fail fast when MongoDB is not reachable instead of waiting for the 30s default
        clientPromise = new MongoClient(config.mongoUri, { serverSelectionTimeoutMS: 5000 }).connect();
        // a failed connection must not be cached, so the next request can try again
        clientPromise.catch(() => { clientPromise = null; });
        debug('Connecting to MongoDB ...');
    }

    const client = await clientPromise;
    return client.db(config.mongoDbName);
}


/**
 * Close the shared connection (used when shutting down).
 */
async function closeDb() {
    if (clientPromise) {
        const client = await clientPromise.catch(() => null);
        clientPromise = null;
        if (client) {
            await client.close();
        }
    }
}


module.exports = { getDb, closeDb };
