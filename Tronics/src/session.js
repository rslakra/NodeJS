/**
 * Login sessions kept in a signed cookie (no server-side session store).
 * The cookie holds the user's id and first name plus an expiry time, signed with HMAC-SHA256,
 * so it cannot be changed without the secret (SESSION_SECRET in .env).
 * @author: Rohtash Lakra
 */
const crypto = require('crypto');
const debug = require('debug')('Tronics:session');
const config = require('./config');

const COOKIE_NAME = 'tronics_session';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

let secret = config.sessionSecret;
if (!secret) {
    // without a configured secret, use a random one: it works, but everyone is logged out on every restart
    secret = crypto.randomBytes(32).toString('hex');
    console.warn('SESSION_SECRET is not set: using a random secret, so logins end when the app restarts. See .env.sample.');
}


const base64url = (value) => Buffer.from(value).toString('base64url');
const sign = (payload) => crypto.createHmac('sha256', secret).update(payload).digest('base64url');


/**
 * @param {{id: string, name: string}} user
 * @returns {string} "<payload>.<signature>"
 */
function createToken(user, now = Date.now()) {
    const payload = base64url(JSON.stringify({ id: user.id, name: user.name, exp: now + MAX_AGE_MS }));
    return `${payload}.${sign(payload)}`;
}


/**
 * @returns {{id: string, name: string}|null} the user, or null when the token is missing, altered or expired
 */
function readToken(token, now = Date.now()) {
    if (typeof token !== 'string') {
        return null;
    }

    const [payload, signature, ...extra] = token.split('.');
    if (!payload || !signature || extra.length) {
        return null;
    }

    const expected = Buffer.from(sign(payload));
    const actual = Buffer.from(signature);
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
        return null;
    }

    try {
        const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        return data.exp > now && data.id && data.name ? { id: data.id, name: data.name } : null;
    } catch (error) {
        return null;
    }
}


/**
 * Read the cookies from a Cookie header into an object.
 */
function parseCookies(header) {
    const cookies = {};
    String(header || '').split(';').forEach((part) => {
        const index = part.indexOf('=');
        if (index > 0) {
            const key = part.slice(0, index).trim();
            if (!key) {
                return;
            }
            try {
                cookies[key] = decodeURIComponent(part.slice(index + 1).trim());
            } catch (error) {
                // ignore a cookie with a broken value
            }
        }
    });
    return cookies;
}


/**
 * Express middleware: sets response.locals.user (used by the templates) and request.user.
 */
function middleware(request, response, next) {
    const user = readToken(parseCookies(request.headers.cookie)[COOKIE_NAME]);
    request.user = user;
    response.locals.user = user;
    next();
}


/**
 * Log the user in by setting the session cookie.
 */
function login(response, user) {
    debug(`Login: ${user.id}`);
    response.cookie(COOKIE_NAME, createToken(user), {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: MAX_AGE_MS,
        path: '/',
    });
}


/**
 * Log the user out by removing the session cookie.
 */
function logout(response) {
    response.clearCookie(COOKIE_NAME, { path: '/' });
}


module.exports = { COOKIE_NAME, createToken, readToken, parseCookies, middleware, login, logout };
