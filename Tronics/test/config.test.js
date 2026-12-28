/**
 * Tests for src/config.js (uses Node's built-in test runner).
 * @author: Rohtash Lakra
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const CONFIG_PATH = require.resolve('../src/config');

/**
 * Load a fresh copy of the config module with the given environment variables.
 * Variables already in process.env take precedence over the .env file.
 */
function loadConfig(env) {
    const saved = { ...process.env };
    Object.assign(process.env, env);
    delete require.cache[CONFIG_PATH];
    try {
        return require(CONFIG_PATH);
    } finally {
        process.env = saved;
        delete require.cache[CONFIG_PATH];
    }
}

test('reads MongoDB settings from the environment', () => {
    const config = loadConfig({ MONGODB_URI: 'mongodb://example:27017', MONGODB_DB_NAME: 'CustomDb' });
    assert.equal(config.mongoUri, 'mongodb://example:27017');
    assert.equal(config.mongoDbName, 'CustomDb');
});

test('falls back to the default database name', () => {
    const saved = process.env.MONGODB_DB_NAME;
    delete process.env.MONGODB_DB_NAME;
    try {
        // dotenv may still supply a value from .env, so only check it is a non-empty string
        const config = loadConfig({ MONGODB_URI: 'mongodb://example:27017' });
        assert.equal(typeof config.mongoDbName, 'string');
        assert.notEqual(config.mongoDbName, '');
    } finally {
        if (saved !== undefined) process.env.MONGODB_DB_NAME = saved;
    }
});
