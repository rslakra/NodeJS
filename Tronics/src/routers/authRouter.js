/**
 * Authentication Router: sign up, log in, log out and password reset.
 * @author: Rohtash Lakra
 */
// import express module
const express = require('express');
// import chalk module
const chalk = require('chalk');
// import debug module
const debug = require('debug')('Tronics:authRouter');
const config = require('../config');
const { getDb } = require('../db');
const users = require('../users');
const session = require('../session');
const mailer = require('../mailer');


// init authRouter
const authRouter = express.Router();

const INVALID_RESET_LINK = 'This password reset link is invalid or has expired. Please request a new one.';


/**
 * Render the sign-up / login page.
 * @param status the HTTP status code
 * @param tab which form to show first: 'signup' or 'login'
 * @param error a message shown above the form
 * @param notice a good-news message shown above the form
 * @param values the previously entered values (never the password), so the user doesn't retype them
 */
function renderForm(response, status, { tab = 'signup', error = null, notice = null, values = {} } = {}) {
    response.status(status).render('signup', { tab, error, notice, values });
}


/**
 * Render the "forgot password" page.
 * @param sent true after a reset link was requested: shows the confirmation instead of the form
 */
function renderForgot(response, status, { error = null, sent = false, values = {} } = {}) {
    response.status(status).render('forgot', { error, sent, values });
}


/**
 * Render the "choose a new password" page for a reset link.
 */
function renderReset(response, status, token, { error = null } = {}) {
    response.status(status).render('reset', { token, error });
}


/**
 * @returns the site's address for links in emails: PUBLIC_URL when it is set, otherwise the address of this request
 */
function siteUrl(request) {
    return config.publicUrl || `${request.protocol}://${request.get('host')}`;
}


/**
 * Show the sign-up page (the page also holds the login form).
 */
authRouter.get('/signUp', (request, response) => {
    debug(`Request SignUp: ${chalk.green(request.url)}`);
    if (request.user) {
        return response.redirect('/');
    }
    renderForm(response, 200);
});


/**
 * Create an account, log the new user in and go to the home page.
 */
authRouter.post('/signUp', async (request, response) => {
    debug(`Request SignUp: ${chalk.green(request.method)} ${request.url}`);
    const { values, password, error } = users.validateSignUp(request.body || {});
    if (error) {
        return renderForm(response, 400, { tab: 'signup', error, values });
    }

    try {
        const user = await users.createUser(await getDb(), { ...values, password });
        session.login(response, user);
        response.redirect(303, '/');
    } catch (failure) {
        if (failure instanceof users.DuplicateEmailError) {
            return renderForm(response, 409, {
                tab: 'signup',
                error: 'An account with this email already exists. Please log in instead.',
                values,
            });
        }
        debug(failure.stack);
        renderForm(response, 503, { tab: 'signup', error: 'Sign up is not available right now. Please try again later.', values });
    }
});


/**
 * Show the same page with the Log In form first.
 * "?reset=1" (added after a password reset) also shows a confirmation message.
 */
authRouter.get('/login', (request, response) => {
    debug(`Request Login: ${chalk.green(request.url)}`);
    if (request.user) {
        return response.redirect('/');
    }
    const notice = request.query.reset === '1' ? 'Your password has been updated. Please log in with your new password.' : null;
    renderForm(response, 200, { tab: 'login', notice });
});


/**
 * Check the credentials, log the user in and go to the home page.
 */
authRouter.post('/login', async (request, response) => {
    debug(`Request Login: ${chalk.green(request.method)} ${request.url}`);
    const { email, password } = request.body || {};
    const values = { email: typeof email === 'string' ? email.trim() : '' };

    try {
        const user = await users.authenticate(await getDb(), email, password);
        if (!user) {
            return renderForm(response, 401, { tab: 'login', error: 'Invalid email or password.', values });
        }
        session.login(response, user);
        response.redirect(303, '/');
    } catch (failure) {
        debug(failure.stack);
        renderForm(response, 503, { tab: 'login', error: 'Log in is not available right now. Please try again later.', values });
    }
});


/**
 * Log out and go to the home page.
 */
authRouter.get('/logout', (request, response) => {
    debug(`Request Logout: ${chalk.green(request.url)}`);
    session.logout(response);
    response.redirect('/');
});


/**
 * Show the "forgot password" page: ask for the account's email address.
 */
authRouter.get('/forgot-password', (request, response) => {
    debug(`Request Forgot Password: ${chalk.green(request.url)}`);
    renderForgot(response, 200);
});


/**
 * Email a password reset link to the address, if an account has it.
 * The answer is the same whether or not the address has an account, so nobody can use this page to find out who is registered.
 */
authRouter.post('/forgot-password', async (request, response) => {
    debug(`Request Forgot Password: ${chalk.green(request.method)} ${request.url}`);
    const { email, error } = users.validateEmail((request.body || {}).email);
    if (error) {
        return renderForgot(response, 400, { error, values: { email } });
    }

    try {
        const reset = await users.createPasswordReset(await getDb(), email);
        if (reset) {
            const link = `${siteUrl(request)}/auth/reset-password/${reset.token}`;
            try {
                await mailer.sendPasswordResetEmail({ to: reset.email, name: reset.name, link });
            } catch (failure) {
                // do not tell the visitor: it would show that the address has an account
                debug(failure.stack);
            }
        }
        renderForgot(response, 200, { sent: true });
    } catch (failure) {
        debug(failure.stack);
        renderForgot(response, 503, { error: 'Password reset is not available right now. Please try again later.', values: { email } });
    }
});


/**
 * The link from the email: show the "choose a new password" form when the link is still good.
 */
authRouter.get('/reset-password/:token', async (request, response) => {
    debug(`Request Reset Password: ${chalk.green(request.method)} (token hidden)`);
    try {
        if (!(await users.isResetTokenValid(await getDb(), request.params.token))) {
            return renderForgot(response, 400, { error: INVALID_RESET_LINK });
        }
        renderReset(response, 200, request.params.token);
    } catch (failure) {
        debug(failure.stack);
        renderForgot(response, 503, { error: 'Password reset is not available right now. Please try again later.' });
    }
});


/**
 * Set the new password, then go to the login page. The link stops working once it has been used.
 */
authRouter.post('/reset-password/:token', async (request, response) => {
    debug(`Request Reset Password: ${chalk.green(request.method)} (token hidden)`);
    const { password, error } = users.validateResetPassword(request.body || {});
    if (error) {
        return renderReset(response, 400, request.params.token, { error });
    }

    try {
        const user = await users.resetPassword(await getDb(), request.params.token, password);
        if (!user) {
            return renderForgot(response, 400, { error: INVALID_RESET_LINK });
        }
        response.redirect(303, '/auth/login?reset=1');
    } catch (failure) {
        debug(failure.stack);
        renderReset(response, 503, request.params.token, { error: 'Password reset is not available right now. Please try again later.' });
    }
});


/**
 * export authRouter
 */
module.exports = authRouter;
