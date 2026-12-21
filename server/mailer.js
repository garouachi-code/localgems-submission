import nodemailer from 'nodemailer'

// Sends the site's emails (for now: password-reset links) through any SMTP
// service, configured in .env (see .env.example).
//
// With no SMTP_HOST, nothing is sent: the message is printed in the server's
// console instead, so password resets can be tried out locally.

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env
const isProduction = process.env.NODE_ENV === 'production'

const transport = SMTP_HOST
  ? nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465, // 465 is TLS from the start; 587 upgrades with STARTTLS
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  })
  : null

if (!transport && isProduction) {
  console.warn('SMTP_HOST is not set: password-reset emails will only be printed in this log, not sent.')
}

export const canSendEmail = Boolean(transport)

// Sends one email, or prints it in the console when no SMTP is set up.
export async function sendMail({ to, subject, text, html }) {
  if (!transport) {
    if (isProduction) {
      // never print the message itself in production: a reset link in the
      // logs would let anyone who can read them take over the account
      console.warn(`Email "${subject}" was not sent: SMTP_HOST is not set.`)
    } else {
      console.log(`\n--- email (not sent: no SMTP_HOST in .env) ---\nTo: ${to}\nSubject: ${subject}\n\n${text}\n----------------------------------------------\n`)
    }
    return
  }
  await transport.sendMail({ from: MAIL_FROM || SMTP_USER, to, subject, text, html })
}
