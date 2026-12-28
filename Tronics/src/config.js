/**
 * Application configuration loaded from the .env file (see .env.sample).
 * Variables already set in the process environment take precedence.
 * @author: Rohtash Lakra
 */
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

module.exports = {
    mongoUri: process.env.MONGODB_URI,
    mongoDbName: process.env.MONGODB_DB_NAME || 'Tronics',
    // secret used to sign the login cookie (see src/session.js); a random one is used when empty
    sessionSecret: process.env.SESSION_SECRET || '',
    // the site's public address, used in the links in emails (e.g. https://tronics.example); when empty, the request's address is used
    publicUrl: (process.env.PUBLIC_URL || '').replace(/\/+$/, ''),
};
