/**
 * Sends the emails the app needs (currently only the password reset email).
 *
 * No mail server is configured, so by default an email is NOT sent: it is printed to the server console,
 * where whoever runs the app can read it. To send real email, replace the transport with setTransport()
 * (for example with a function that calls an SMTP library) before the app starts handling requests.
 * @author: Rohtash Lakra
 */
const debug = require('debug')('Tronics:mailer');


/**
 * Default transport: print the email to the console.
 * @param {{to: string, subject: string, text: string}} message
 */
async function consoleTransport(message) {
    const line = '-'.repeat(70);
    console.log([
        '',
        line,
        'EMAIL (not sent: no mail server is configured, so it is printed here)',
        `To:      ${message.to}`,
        `Subject: ${message.subject}`,
        '',
        message.text,
        line,
        '',
    ].join('\n'));
}

let transport = consoleTransport;


/**
 * Replace the function that delivers emails.
 * @param {function} send async function taking {to, subject, text}
 */
function setTransport(send) {
    transport = send;
}


/**
 * Send the "reset your password" email.
 * @param {{to: string, name: string, link: string}} details the address, the person's first name and the reset link
 */
async function sendPasswordResetEmail({ to, name, link }) {
    debug(`Password reset email for ${to}`);
    await transport({
        to,
        subject: 'Reset your Tronics password',
        text: [
            `Hi ${name},`,
            '',
            'Someone asked to reset the password of your Tronics account.',
            'To choose a new password, open this link:',
            '',
            link,
            '',
            'The link works once and expires in 1 hour.',
            'If you did not ask for this, you can ignore this email: your password stays the same.',
        ].join('\n'),
    });
}


module.exports = { setTransport, sendPasswordResetEmail };
