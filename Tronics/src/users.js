/**
 * Users: validation, password hashing, password reset and the "users" collection.
 * Every function that touches the database takes the db as its first argument, so it can be tested with a fake.
 * @author: Rohtash Lakra
 */
const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);

// name of the collection that stores the users
const USERS_COLLECTION = 'users';
// password limits (the upper limit keeps the hashing cost bounded)
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 200;
const NAME_MAX_LENGTH = 50;
const EMAIL_MAX_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HASH_LENGTH = 64;
// a password reset link works once, for one hour
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;


/**
 * Thrown when a sign-up uses an email that already has an account.
 */
class DuplicateEmailError extends Error {
    constructor() {
        super('An account with this email already exists');
        this.name = 'DuplicateEmailError';
    }
}


/**
 * Hash a password with scrypt and a random salt.
 * @returns {string} "scrypt$<salt hex>$<hash hex>"
 */
async function hashPassword(password) {
    const salt = crypto.randomBytes(16);
    const hash = await scrypt(password, salt, HASH_LENGTH);
    return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}


/**
 * Check a password against a value from hashPassword().
 */
async function verifyPassword(password, stored) {
    const parts = String(stored || '').split('$');
    if (parts.length !== 3 || parts[0] !== 'scrypt') {
        return false;
    }

    const expected = Buffer.from(parts[2], 'hex');
    const actual = await scrypt(password, Buffer.from(parts[1], 'hex'), expected.length);
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}


/**
 * Check an email address.
 * @returns {{email: string, error: string|null}} the cleaned (trimmed, lower-case) email and the problem found
 */
function validateEmail(value) {
    const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
    const valid = EMAIL_PATTERN.test(email) && email.length <= EMAIL_MAX_LENGTH;
    return { email, error: valid ? null : 'Please enter a valid email address.' };
}


/**
 * Check a new password.
 * @returns {string|null} the problem found, or null when the password is fine
 */
function validatePassword(password) {
    if (typeof password !== 'string' || password.length < PASSWORD_MIN_LENGTH) {
        return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
    }
    if (password.length > PASSWORD_MAX_LENGTH) {
        return `Password can be at most ${PASSWORD_MAX_LENGTH} characters.`;
    }
    return null;
}


/**
 * Validate the sign-up form.
 * @returns {{values: object, password: string, error: string|null}} the cleaned values and the first problem found
 */
function validateSignUp(body) {
    const text = (value) => (typeof value === 'string' ? value.trim() : '');
    const values = {
        firstName: text(body.firstName),
        lastName: text(body.lastName),
        email: validateEmail(body.email).email,
    };
    const password = typeof body.password === 'string' ? body.password : '';

    let error = null;
    if (!values.firstName) {
        error = 'First name is required.';
    } else if (!values.lastName) {
        error = 'Last name is required.';
    } else if (values.firstName.length > NAME_MAX_LENGTH || values.lastName.length > NAME_MAX_LENGTH) {
        error = `Names can be at most ${NAME_MAX_LENGTH} characters.`;
    } else if (validateEmail(body.email).error) {
        error = validateEmail(body.email).error;
    } else {
        error = validatePassword(password);
    }

    return { values, password, error };
}


/**
 * Validate the "choose a new password" form.
 * @returns {{password: string, error: string|null}}
 */
function validateResetPassword(body) {
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmation = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

    let error = validatePassword(password);
    if (!error && password !== confirmation) {
        error = 'The two passwords do not match.';
    }
    return { password, error };
}


// one unique index on the email, and a lookup index for reset links, created once per database connection
const indexedDbs = new WeakSet();

async function ensureIndexes(db) {
    if (!indexedDbs.has(db)) {
        const users = db.collection(USERS_COLLECTION);
        await users.createIndex({ email: 1 }, { unique: true });
        await users.createIndex({ 'passwordReset.tokenHash': 1 }, { sparse: true });
        indexedDbs.add(db);
    }
}


/**
 * Create a user. The password is stored only as a hash.
 * @throws {DuplicateEmailError} when the email is already registered
 * @returns {{id: string, name: string}} the new user, in the shape the login cookie needs
 */
async function createUser(db, { firstName, lastName, email, password }) {
    await ensureIndexes(db);

    try {
        const result = await db.collection(USERS_COLLECTION).insertOne({
            firstName,
            lastName,
            email,
            passwordHash: await hashPassword(password),
            createdAt: new Date(),
        });
        return { id: String(result.insertedId), name: firstName };
    } catch (error) {
        // 11000 = duplicate key: the unique email index rejected it
        if (error && error.code === 11000) {
            throw new DuplicateEmailError();
        }
        throw error;
    }
}


// a hash to check against when the email is unknown, so the response time doesn't reveal which emails exist
let dummyHash = null;

/**
 * Check an email and password.
 * @returns {{id: string, name: string}|null} the user, or null when the email or password is wrong
 */
async function authenticate(db, email, password) {
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const candidate = typeof password === 'string' ? password : '';
    const user = normalizedEmail ? await db.collection(USERS_COLLECTION).findOne({ email: normalizedEmail }) : null;

    if (!user) {
        dummyHash = dummyHash || await hashPassword('not-a-real-password');
        await verifyPassword(candidate, dummyHash);
        return null;
    }

    if (candidate.length > PASSWORD_MAX_LENGTH || !(await verifyPassword(candidate, user.passwordHash))) {
        return null;
    }
    return { id: String(user._id), name: user.firstName };
}


const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

// findOneAndUpdate returns { value: document } in driver 4 and the document itself in newer drivers
const unwrap = (result) => (result && typeof result === 'object' && 'value' in result ? result.value : result);


/**
 * Start a password reset: store a one-hour, single-use token for the account with this email.
 * Only a hash of the token is stored, so a copy of the database cannot be used to reset passwords.
 * @returns {{token: string, name: string, email: string}|null} the token to put in the email link, or null when no account has this email
 */
async function createPasswordReset(db, email, now = Date.now()) {
    await ensureIndexes(db);

    const token = crypto.randomBytes(32).toString('base64url');
    const result = await db.collection(USERS_COLLECTION).findOneAndUpdate(
        { email },
        { $set: { passwordReset: { tokenHash: sha256(token), expiresAt: new Date(now + RESET_TOKEN_TTL_MS) } } },
        { projection: { firstName: 1, email: 1 } },
    );

    const user = unwrap(result);
    return user ? { token, name: user.firstName, email: user.email } : null;
}


/**
 * @returns {boolean} true when the reset token exists and has not expired
 */
async function isResetTokenValid(db, token, now = Date.now()) {
    if (typeof token !== 'string' || !token) {
        return false;
    }
    const user = await db.collection(USERS_COLLECTION).findOne(
        { 'passwordReset.tokenHash': sha256(token), 'passwordReset.expiresAt': { $gt: new Date(now) } },
        { projection: { _id: 1 } },
    );
    return Boolean(user);
}


/**
 * Finish a password reset: set the new password and use up the token (one atomic update, so a link works once).
 * @returns {{id: string, name: string}|null} the user, or null when the token is unknown, used or expired
 */
async function resetPassword(db, token, newPassword, now = Date.now()) {
    if (typeof token !== 'string' || !token) {
        return null;
    }

    const passwordHash = await hashPassword(newPassword);
    const result = await db.collection(USERS_COLLECTION).findOneAndUpdate(
        { 'passwordReset.tokenHash': sha256(token), 'passwordReset.expiresAt': { $gt: new Date(now) } },
        { $set: { passwordHash }, $unset: { passwordReset: '' } },
        { returnDocument: 'after', projection: { firstName: 1 } },
    );

    const user = unwrap(result);
    return user ? { id: String(user._id), name: user.firstName } : null;
}


module.exports = {
    DuplicateEmailError,
    RESET_TOKEN_TTL_MS,
    hashPassword,
    verifyPassword,
    validateEmail,
    validatePassword,
    validateSignUp,
    validateResetPassword,
    createUser,
    authenticate,
    createPasswordReset,
    isResetTokenValid,
    resetPassword,
};
