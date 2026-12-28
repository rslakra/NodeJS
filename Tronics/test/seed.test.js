/**
 * Tests for src/seed.js (uses Node's built-in test runner and a fake database, so MongoDB is not needed).
 * @author: Rohtash Lakra
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const { seedSessions } = require('../src/seed');

/**
 * Minimal in-memory stand-in for a MongoDB database with one collection.
 */
function fakeDb(initialDocs = []) {
    const docs = [...initialDocs];
    return {
        docs,
        collection: (name) => {
            assert.equal(name, 'sessions');
            return {
                findOne: async () => docs[0] || null,
                insertMany: async (items) => {
                    docs.push(...items);
                    return { insertedCount: items.length };
                },
            };
        },
    };
}

test('seeds the sessions when the collection is empty', async () => {
    const db = fakeDb();
    const sessions = [{ id: 1, title: 'One' }, { id: 2, title: 'Two' }];

    const result = await seedSessions(db, sessions);

    assert.deepEqual(result, { seeded: true, inserted: 2 });
    assert.equal(db.docs.length, 2);
});

test('does not insert again when sessions already exist', async () => {
    const db = fakeDb([{ id: 1, title: 'Existing' }]);

    const result = await seedSessions(db, [{ id: 2, title: 'New' }]);

    assert.deepEqual(result, { seeded: false, inserted: 0 });
    assert.equal(db.docs.length, 1);
});

test('does not modify the source session objects', async () => {
    const sessions = [{ id: 1, title: 'One' }];

    await seedSessions(fakeDb(), sessions);

    assert.deepEqual(sessions, [{ id: 1, title: 'One' }]);
});

test('the bundled sessions.json can be loaded and has sessions', async () => {
    const db = fakeDb();

    const result = await seedSessions(db);

    assert.equal(result.seeded, true);
    assert.ok(result.inserted > 0);
});
