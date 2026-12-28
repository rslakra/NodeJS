/**
 * Tests for src/mailer.js.
 * @author: Rohtash Lakra
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const mailer = require('../src/mailer');

const details = { to: 'ada@example.com', name: 'Ada', link: 'http://localhost:4000/auth/reset-password/abc123' };


test('the password reset email has the address, the name and the link', async () => {
    const sent = [];
    mailer.setTransport(async (message) => { sent.push(message); });

    await mailer.sendPasswordResetEmail(details);

    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, 'ada@example.com');
    assert.match(sent[0].subject, /reset/i);
    assert.match(sent[0].text, /Hi Ada,/);
    assert.ok(sent[0].text.includes(details.link));
    assert.match(sent[0].text, /1 hour/);
});

test('by default the email is printed to the console, not sent', async () => {
    const lines = [];
    const original = console.log;
    console.log = (...args) => lines.push(args.join(' '));
    try {
        // restore the default transport by sending through a fresh copy of the module
        delete require.cache[require.resolve('../src/mailer')];
        await require('../src/mailer').sendPasswordResetEmail(details);
    } finally {
        console.log = original;
    }

    const output = lines.join('\n');
    assert.match(output, /not sent/);
    assert.ok(output.includes('To:      ada@example.com'));
    assert.ok(output.includes(details.link));
});

test('a failing transport makes sendPasswordResetEmail fail, so the caller can handle it', async () => {
    mailer.setTransport(async () => { throw new Error('mail server down'); });

    await assert.rejects(mailer.sendPasswordResetEmail(details), /mail server down/);
});
