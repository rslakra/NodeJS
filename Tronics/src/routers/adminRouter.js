/**
 * Admin Router
 * @author: Rohtash Lakra
 */
const express = require('express');
const debug = require('debug')('Tronics:adminRouter');
// import the database seeding
const { seedDatabase } = require('../seed');

const adminRouter = express.Router();


/**
 * Seeds the sessions from src/data/sessions.json into MongoDB when the sessions collection is empty.
 * The app already does this on start; calling it again is safe and does not insert duplicates.
 */
adminRouter.route('/').get(async (request, response) => {
    try {
        response.json(await seedDatabase());
    } catch (error) {
        debug(error.stack);
        response.status(500).json({ error: error.message });
    }
});


module.exports = adminRouter;
