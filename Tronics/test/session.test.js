/**
 * Tests for src/session.js (signed login cookie).
 * @author: Rohtash Lakra
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const session = require('../src/session');

const user = { id: 'abc123', name: 'Ada' };
const DAY = 24 * 60 * 60 * 1000;


test('a token round-trips back to the user', () => {
    assert.deepEqual(session.readToken(session.createToken(user)), user);
});

test('a token stops working after it expires', () => {
    const now = Date.now();
    const token = session.createToken(user, now);

    assert.deepEqual(session.readToken(token, now + 6 * DAY), user);
    assert.equal(session.readToken(token, now + 8 * DAY), null);
});

test('a changed payload or signature is rejected', () => {
    const [payload, signature] = session.createToken(user).split('.');
    const forgedPayload = Buffer.from(JSON.stringify({ id: 'other', name: 'Mallory', exp: Date.now() + DAY })).toString('base64url');

    assert.equal(session.readToken(`${forgedPayload}.${signature}`), null);
    assert.equal(session.readToken(`${payload}.${signature.slice(0, -2)}AA`), null);
});

test('missing or malformed tokens are rejected', () => {
    for (const bad of [undefined, null, '', 'abc', 'a.b.c', '.', 42, {}]) {
        assert.equal(session.readToken(bad), null);
    }
});

test('parseCookies reads a Cookie header', () => {
    assert.deepEqual(session.parseCookies('a=1; tronics_session=x.y; b=hello%20there'), { a: '1', tronics_session: 'x.y', b: 'hello there' });
    assert.deepEqual(session.parseCookies(undefined), {});
    assert.deepEqual(session.parseCookies('broken; =x; ok=1'), { ok: '1' });
});

test('the middleware sets the user from a valid cookie only', () => {
    const run = (cookie) => {
        const request = { headers: { cookie } };
        const response = { locals: {} };
        let called = false;
        session.middleware(request, response, () => { called = true; });
        assert.ok(called);
        return { request, response };
    };

    const valid = run(`${session.COOKIE_NAME}=${session.createToken(user)}`);
    assert.deepEqual(valid.request.user, user);
    assert.deepEqual(valid.response.locals.user, user);

    assert.equal(run(`${session.COOKIE_NAME}=garbage`).response.locals.user, null);
    assert.equal(run(undefined).response.locals.user, null);
});
