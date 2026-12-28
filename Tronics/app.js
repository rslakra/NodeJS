/**
 * Initial application.
 * @author: Rohtash Lakra
 */
// npm install express
// import express module
const express = require('express');
// import chalk module
const chalk = require('chalk');
// import debug module
const debug = require('debug')('Tronics');
// import morgan module
const morgan = require('morgan');
// import path module
const path = require('path');


// define listening port
const PORT = process.env.PORT || 4000;


// init express app
const app = express();

// init sessionRouter 
const sessionRouter = require("./src/routers/sessionRouter");
const adminRouter = require("./src/routers/adminRouter");
const authRouter = require("./src/routers/authRouter");
const pageRouter = require("./src/routers/pageRouter");
// import the first-start database seeding
const { seedDatabase } = require("./src/seed");

/**
 * bind modules/resources
 */
// keep password reset tokens out of the request log
morgan.token('url', (request) => (request.originalUrl || request.url).replace(/(\/auth\/reset-password\/)[^/?#]+/, '$1[token]'));
// use morgan like morgan('combined') or morgan('tiny')
app.use(morgan('tiny'))
// bind static resources to load automatically from 'public' folder
app.use(express.static(path.join(__dirname, '/public/')));
// app.use('*/public',express.static(path.join(__dirname, '/public/')));
// read HTML form posts (sign up / log in) into request.body
app.use(express.urlencoded({ extended: false }));
// work out who is logged in from the signed cookie (sets request.user and response.locals.user)
app.use(require('./src/session').middleware);

/**
 * set templates
 */
app.set('views', './src/views');
app.set('view engine', 'ejs');
// make the shared menu links (src/navigation.js) available to every template
app.locals.navigation = require('./src/navigation');


// handle sessions request with sessionRouter
app.use('/sessions', sessionRouter);
app.use('/admin', adminRouter);
app.use('/auth', authRouter);
// handle informational pages (support, careers, privacy-policy, media-inquiries, help)
app.use('/', pageRouter);


// consume '/' request
app.get(["/", "/index.html"], (request, response) => {
    // console.log(`Request: ${request.url}`)
    debug(`Request: ${chalk.green(request.url)}`);
    // response.send("Welcome to Node.js Application.");
    response.render('index', { title: 'Dashboard', businessName: 'RSL Inc', data: ['Home', 'About Us', 'Contact Us'] });
});


/**
 * seed the database (first start only), then register the listener on the configured port
 */
async function start() {
    try {
        const { seeded, inserted, database } = await seedDatabase();
        if (seeded) {
            console.log(`Seeded ${chalk.green(inserted)} sessions into the "${database}" database.`);
        }
    } catch (error) {
        // keep the app running: static pages work without the database
        // some MongoDB errors (e.g. server selection timeouts) have an empty message, so fall back to the name
        console.error(chalk.red(`Could not seed MongoDB: ${error.message || error.name}`));
        console.error(chalk.red('Pages that use the database will fail until MongoDB is reachable.'));
    }

    const server = app.listen(PORT, () => {
        debug(`Listening on port ${chalk.green(PORT)} ...`);
        // always print the launch URL, regardless of the DEBUG filter
        console.log(`Tronics is running at ${chalk.cyan(`http://localhost:${PORT}`)}`);
    });

    // print a readable message instead of a stack trace when the port is taken
    server.on('error', (error) => {
        if (error.code === 'EADDRINUSE') {
            console.error(chalk.red(`Port ${PORT} is already in use. Stop the other process or run: make start PORT=<other port>`));
            process.exit(1);
        }
        throw error;
    });
}

start();

