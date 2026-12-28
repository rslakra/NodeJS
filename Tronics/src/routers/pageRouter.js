/**
 * Page Router: the content and informational pages linked from the site header and footer.
 * @author: Rohtash Lakra
 */
// import express module
const express = require('express');
// import chalk module
const chalk = require('chalk');
// import debug module
const debug = require('debug')('Tronics:pageRouter');


// init pageRouter
const pageRouter = express.Router();


/**
 * Page content, keyed by URL path (rendered with views/page.ejs).
 */
const pages = {
    '/support': {
        heading: 'Support',
        paragraphs: [
            'Need a hand with your tickets or your account? Our support team is here to help.',
            'Email support@tronics.example and we will get back to you as soon as we can. You can also read the Help page for quick answers.'
        ]
    },
    '/careers': {
        heading: 'Careers',
        paragraphs: [
            'We are always looking for curious people who like taking tech to the world.',
            'There are no open positions right now. Please check back soon.'
        ]
    },
    '/privacy-policy': {
        heading: 'Privacy Policy',
        paragraphs: [
            'This site is created for demonstrative purposes only and does not offer any real products or services.',
            'Please do not enter real personal information on this site.'
        ]
    },
    '/media-inquiries': {
        heading: 'Media Inquiries',
        paragraphs: [
            'Members of the press can reach our media team at media@tronics.example.',
            'Please include your name, the publication you write for and your deadline.'
        ]
    },
    '/help': {
        heading: 'Help',
        paragraphs: [
            'Browse the conference sessions on the Sessions page and use "Learn More" to read about each one.',
            'To get a ticket, use the "Sign up today" button on the home page.',
            'Still stuck? Visit the Support page.'
        ]
    }
};


/**
 * Content pages, keyed by URL path. Each is rendered from the view with the given name.
 * The paths keep the ".html" ending because the site menus link to them.
 */
const contentPages = {
    '/our-story.html': 'our-story',
    '/robotics.html': 'robotics',
    '/media.html': 'media'
};


/**
 * register a GET route for every content page
 */
Object.entries(contentPages).forEach(([path, view]) => {
    pageRouter.get(path, (request, response) => {
        debug(`Request Content Page: ${chalk.green(request.url)}`);
        response.render(view);
    });
});


/**
 * register a GET route for every page
 */
Object.entries(pages).forEach(([path, page]) => {
    pageRouter.get(path, (request, response) => {
        debug(`Request Page: ${chalk.green(request.url)}`);
        response.render('page', { pageTitle: `Tronics - ${page.heading}`, ...page });
    });
});


/**
 * export pageRouter
 */
module.exports = pageRouter;
