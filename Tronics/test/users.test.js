/**
 * Tests for src/users.js (uses Node's built-in test runner and a fake database, so MongoDB is not needed).
 * @author: Rohtash Lakra
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const users = require('../src/users');

/**
 * Minimal in-memory stand-in for a MongoDB database with a "users" collection and a unique email index.
 * It understands just the queries and updates that src/users.js uses.
 */
function fakeDb() {
    const docs = [];
    let nextId = 1;

    // dotted paths like 'passwordReset.tokenHash'
    const read = (doc, path) => path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), doc);
    const matches = (doc, query) => Object.entries(query).every(([path, expected]) => {
        const actual = read(doc, path);
        if (expected && typeof expected === 'object' && !(expected instanceof Date) && '$gt' in expected) {
            return actual !== undefined && actual > expected.$gt;
        }
        return actual === expected;
    });

    return {
        docs,
        collection: (name) => {
            assert.equal(name, 'users');
            return {
                createIndex: async () => 'index',
                findOne: async (query) => docs.find((doc) => matches(doc, query)) || null,
                insertOne: async (doc) => {
                    if (docs.some((existing) => existing.email === doc.email)) {
                        const error = new Error('E11000 duplicate key');
                        error.code = 11000;
                        throw error;
                    }
                    const saved = { ...doc, _id: `id-${nextId++}` };
                    docs.push(saved);
                    return { insertedId: saved._id };
                },
                // driver 4 style: { value: document }
                findOneAndUpdate: async (query, update, options = {}) => {
                    const doc = docs.find((candidate) => matches(candidate, query));
                    if (!doc) {
                        return { value: null };
                    }
                    const before = { ...doc };
                    Object.assign(doc, update.$set || {});
                    Object.keys(update.$unset || {}).forEach((key) => delete doc[key]);
                    return { value: options.returnDocument === 'after' ? doc : before };
                },
            };
        },
    };
}

const goodForm = { firstName: ' Ada ', lastName: 'Lovelace', email: ' Ada@Example.COM ', password: 'correct horse' };

/** Create the example user in a fresh fake database. */
async function dbWithAda() {
    const db = fakeDb();
    const { values, password } = users.validateSignUp(goodForm);
    await users.createUser(db, { ...values, password });
    return db;
}


test('hashes a password and verifies it', async () => {
    const hash = await users.hashPassword('secret-password');

    assert.match(hash, /^scrypt\$[0-9a-f]+\$[0-9a-f]+$/);
    assert.ok(!hash.includes('secret-password'));
    assert.equal(await users.verifyPassword('secret-password', hash), true);
    assert.equal(await users.verifyPassword('wrong-password', hash), false);
});

test('the same password gets a different hash each time (random salt)', async () => {
    assert.notEqual(await users.hashPassword('same'), await users.hashPassword('same'));
});

test('verifyPassword rejects a malformed stored hash', async () => {
    assert.equal(await users.verifyPassword('x', ''), false);
    assert.equal(await users.verifyPassword('x', 'plain-text'), false);
    assert.equal(await users.verifyPassword('x', undefined), false);
});

test('validateSignUp trims names, lower-cases the email and accepts a good form', () => {
    const { values, password, error } = users.validateSignUp(goodForm);

    assert.equal(error, null);
    assert.deepEqual(values, { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' });
    assert.equal(password, 'correct horse');
});

test('validateSignUp reports the first problem', () => {
    const problem = (changes) => users.validateSignUp({ ...goodForm, ...changes }).error;

    assert.match(problem({ firstName: '  ' }), /First name/);
    assert.match(problem({ lastName: '' }), /Last name/);
    assert.match(problem({ email: 'not-an-email' }), /email/);
    assert.match(problem({ password: 'short' }), /at least 8/);
    assert.match(problem({ firstName: 'x'.repeat(51) }), /at most 50/);
    assert.match(problem({ password: 'x'.repeat(201) }), /at most 200/);
});

test('validateSignUp handles missing or non-text fields', () => {
    assert.ok(users.validateSignUp({}).error);
    assert.ok(users.validateSignUp({ ...goodForm, password: ['a', 'b'] }).error);
    assert.ok(users.validateSignUp({ ...goodForm, email: { $gt: '' } }).error);
});

test('createUser stores a hash, never the password', async () => {
    const db = fakeDb();
    const { values, password } = users.validateSignUp(goodForm);

    const user = await users.createUser(db, { ...values, password });

    assert.deepEqual(user, { id: 'id-1', name: 'Ada' });
    assert.equal(db.docs.length, 1);
    assert.equal(db.docs[0].email, 'ada@example.com');
    assert.ok(db.docs[0].passwordHash.startsWith('scrypt$'));
    assert.ok(!JSON.stringify(db.docs[0]).includes('correct horse'));
});

test('createUser rejects a second account with the same email', async () => {
    const db = await dbWithAda();
    const { values, password } = users.validateSignUp(goodForm);

    await assert.rejects(users.createUser(db, { ...values, password }), users.DuplicateEmailError);
    assert.equal(db.docs.length, 1);
});

test('authenticate accepts the right password and ignores email case and spaces', async () => {
    const db = await dbWithAda();

    assert.deepEqual(await users.authenticate(db, '  ADA@example.com ', 'correct horse'), { id: 'id-1', name: 'Ada' });
});

test('authenticate returns null for a wrong password, an unknown email or bad input', async () => {
    const db = await dbWithAda();

    assert.equal(await users.authenticate(db, 'ada@example.com', 'wrong password'), null);
    assert.equal(await users.authenticate(db, 'nobody@example.com', 'correct horse'), null);
    assert.equal(await users.authenticate(db, undefined, undefined), null);
    assert.equal(await users.authenticate(db, { $ne: '' }, 'correct horse'), null);
});


// ---- email and password checks ----

test('validateEmail trims and lower-cases, and rejects bad addresses', () => {
    assert.deepEqual(users.validateEmail('  Ada@Example.COM '), { email: 'ada@example.com', error: null });
    assert.match(users.validateEmail('nope').error, /valid email/);
    assert.match(users.validateEmail('').error, /valid email/);
    assert.match(users.validateEmail(undefined).error, /valid email/);
    assert.match(users.validateEmail({ $ne: '' }).error, /valid email/);
    assert.match(users.validateEmail(`${'a'.repeat(250)}@b.co`).error, /valid email/);
});

test('validatePassword enforces the length limits', () => {
    assert.equal(users.validatePassword('12345678'), null);
    assert.match(users.validatePassword('1234567'), /at least 8/);
    assert.match(users.validatePassword('x'.repeat(201)), /at most 200/);
    assert.match(users.validatePassword(undefined), /at least 8/);
    assert.match(users.validatePassword(['12345678']), /at least 8/);
});

test('validateResetPassword needs a good password that matches its confirmation', () => {
    assert.deepEqual(users.validateResetPassword({ password: 'new password', confirmPassword: 'new password' }), { password: 'new password', error: null });
    assert.match(users.validateResetPassword({ password: 'new password', confirmPassword: 'other one' }).error, /do not match/);
    assert.match(users.validateResetPassword({ password: 'short', confirmPassword: 'short' }).error, /at least 8/);
    assert.match(users.validateResetPassword({}).error, /at least 8/);
});


// ---- password reset ----

const HOUR = 60 * 60 * 1000;

test('createPasswordReset returns a token, and stores only its hash and an expiry', async () => {
    const db = await dbWithAda();
    const now = Date.now();

    const reset = await users.createPasswordReset(db, 'ada@example.com', now);

    assert.equal(reset.name, 'Ada');
    assert.equal(reset.email, 'ada@example.com');
    assert.match(reset.token, /^[A-Za-z0-9_-]{43}$/);
    const stored = db.docs[0].passwordReset;
    assert.match(stored.tokenHash, /^[0-9a-f]{64}$/);
    assert.equal(stored.expiresAt.getTime(), now + HOUR);
    assert.ok(!JSON.stringify(db.docs[0]).includes(reset.token), 'the token itself must not be stored');
});

test('createPasswordReset returns null when no account has the email', async () => {
    const db = await dbWithAda();

    assert.equal(await users.createPasswordReset(db, 'nobody@example.com'), null);
    assert.equal(db.docs[0].passwordReset, undefined);
});

test('each reset token is different, and a newer request replaces the older link', async () => {
    const db = await dbWithAda();
    const first = await users.createPasswordReset(db, 'ada@example.com');
    const second = await users.createPasswordReset(db, 'ada@example.com');

    assert.notEqual(first.token, second.token);
    assert.equal(await users.isResetTokenValid(db, first.token), false);
    assert.equal(await users.isResetTokenValid(db, second.token), true);
});

test('isResetTokenValid accepts a fresh token and rejects expired, unknown and bad ones', async () => {
    const db = await dbWithAda();
    const now = Date.now();
    const { token } = await users.createPasswordReset(db, 'ada@example.com', now);

    assert.equal(await users.isResetTokenValid(db, token, now + HOUR - 1000), true);
    assert.equal(await users.isResetTokenValid(db, token, now + HOUR + 1000), false);
    assert.equal(await users.isResetTokenValid(db, 'not-a-real-token', now), false);
    assert.equal(await users.isResetTokenValid(db, '', now), false);
    assert.equal(await users.isResetTokenValid(db, undefined, now), false);
    assert.equal(await users.isResetTokenValid(db, { $ne: '' }, now), false);
});

test('resetPassword sets the new password: the new one logs in, the old one no longer does', async () => {
    const db = await dbWithAda();
    const { token } = await users.createPasswordReset(db, 'ada@example.com');

    const user = await users.resetPassword(db, token, 'a brand new password');

    assert.deepEqual(user, { id: 'id-1', name: 'Ada' });
    assert.deepEqual(await users.authenticate(db, 'ada@example.com', 'a brand new password'), { id: 'id-1', name: 'Ada' });
    assert.equal(await users.authenticate(db, 'ada@example.com', 'correct horse'), null);
    assert.ok(!JSON.stringify(db.docs[0]).includes('a brand new password'));
});

test('a reset link works only once', async () => {
    const db = await dbWithAda();
    const { token } = await users.createPasswordReset(db, 'ada@example.com');

    assert.ok(await users.resetPassword(db, token, 'first new password'));
    assert.equal(db.docs[0].passwordReset, undefined);
    assert.equal(await users.resetPassword(db, token, 'second new password'), null);
    assert.equal(await users.authenticate(db, 'ada@example.com', 'second new password'), null);
    assert.ok(await users.authenticate(db, 'ada@example.com', 'first new password'));
});

test('resetPassword refuses an expired, unknown or malformed token and changes nothing', async () => {
    const db = await dbWithAda();
    const now = Date.now();
    const { token } = await users.createPasswordReset(db, 'ada@example.com', now);
    const before = db.docs[0].passwordHash;

    assert.equal(await users.resetPassword(db, token, 'too late password', now + HOUR + 1000), null);
    assert.equal(await users.resetPassword(db, 'unknown-token', 'some new password', now), null);
    assert.equal(await users.resetPassword(db, undefined, 'some new password', now), null);
    assert.equal(await users.resetPassword(db, { $ne: '' }, 'some new password', now), null);
    assert.equal(db.docs[0].passwordHash, before);
});

test('resetPassword also works with a driver that returns the document itself', async () => {
    const db = await dbWithAda();
    const { token } = await users.createPasswordReset(db, 'ada@example.com');
    // newer drivers return the document, not { value: document }
    const original = db.collection('users');
    const wrapped = { collection: () => ({ ...original, findOneAndUpdate: async (...args) => (await original.findOneAndUpdate(...args)).value }) };

    assert.deepEqual(await users.resetPassword(wrapped, token, 'newer driver password'), { id: 'id-1', name: 'Ada' });
});
