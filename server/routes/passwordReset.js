import { Router } from 'express'
import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { usersCollection, passwordResetsCollection } from '../db.js'
import { startSession, toPublicUser, asyncRoute } from '../auth.js'
import { EMAIL_RE, MIN_PASSWORD } from '../validation.js'
import { sendMail } from '../mailer.js'

export const router = Router()

const LINK_MINUTES = 60

// Where the link in the email points. Always from .env, never from the
// request: a forged Host or Origin header could otherwise send the token to
// someone else's site.
const APP_URL = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')

// Hashes a reset token with SHA-256, so the real token is never stored.
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex')

// A link that is real, unused and not expired → its record; otherwise null.
async function findValidReset(token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return null
  return passwordResetsCollection.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } })
}

// Makes text safe to put inside the HTML email.
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

// Builds the password-reset email (subject, plain text and HTML).
function resetEmail(user, link) {
  const name = user.displayName || user.username
  const text = [
    `Hello ${name},`,
    '',
    'Someone (hopefully you) asked to reset the password for your LocalGems account.',
    `Choose a new one here — the link works once, for the next ${LINK_MINUTES} minutes:`,
    '',
    link,
    '',
    'If you didn’t ask for this, ignore this email: your password stays as it is.',
    '',
    '— LocalGems',
  ].join('\n')

  const html = `<!doctype html>
<html><body style="margin:0;padding:32px 16px;background:#13100d;font-family:Georgia,'Times New Roman',serif;color:#cfc3ae">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;border:1px solid #6b5631;background:#1a1612">
      <tr><td style="padding:36px 32px 32px">
        <p style="margin:0 0 24px;font-size:13px;letter-spacing:4px;text-transform:uppercase;color:#d8b674">LocalGems</p>
        <h1 style="margin:0 0 16px;font-size:28px;font-weight:normal;color:#f1e8d8">Reset your password</h1>
        <p style="margin:0 0 16px;font-size:16px;line-height:1.6">Hello ${escapeHtml(name)}, someone (hopefully you) asked to reset the password for your account.</p>
        <p style="margin:0 0 28px;font-size:16px;line-height:1.6">The link works once, for the next ${LINK_MINUTES} minutes.</p>
        <p style="margin:0 0 28px"><a href="${escapeHtml(link)}" style="display:inline-block;padding:14px 26px;background:#c9a35c;color:#1c140a;font-family:Arial,sans-serif;font-size:13px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;text-decoration:none">Choose a new password</a></p>
        <p style="margin:0;font-size:14px;line-height:1.6;color:#a3967f">If you didn’t ask for this, ignore this email: your password stays as it is.</p>
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`

  return { subject: 'Reset your LocalGems password', text, html }
}

// POST /api/auth/forgot-password — { email }
// Always the same answer, as fast whether or not the email has an account,
// so this form can't be used to find out who is registered.
router.post('/forgot-password', asyncRoute(async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase()
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'Please enter the email address you signed up with.' })
  }

  res.json({ ok: true })

  // after answering: the response time says nothing about the account
  try {
    await sendResetLink(email)
  } catch (error) {
    console.error('Could not send the password-reset email:', error.message)
  }
}))

// Creates a new one-hour reset link for this email's account and emails it.
async function sendResetLink(email) {
  const user = await usersCollection.findOne({ email }, { projection: { username: 1, displayName: 1, email: 1 } })
  if (!user) return

  const token = crypto.randomBytes(32).toString('hex')
  await passwordResetsCollection.deleteMany({ userId: user._id }) // only the newest link works
  await passwordResetsCollection.insertOne({
    userId: user._id,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + LINK_MINUTES * 60 * 1000),
    createdAt: new Date(),
  })

  // the token rides in the #fragment, which browsers never send to servers or in Referer headers
  const link = `${APP_URL}/#/reset-password?token=${token}`
  await sendMail({ to: user.email, ...resetEmail(user, link) })
}

// POST /api/auth/reset-password/check — { token } → { valid, username }
// Lets the page say "this link has expired" before anyone types a password.
router.post('/reset-password/check', asyncRoute(async (req, res) => {
  const reset = await findValidReset(req.body?.token)
  const user = reset && await usersCollection.findOne({ _id: reset.userId }, { projection: { username: 1 } })
  res.json(user ? { valid: true, username: user.username } : { valid: false })
}))

// POST /api/auth/reset-password — { token, password }
// Sets the new password, signs out every other device, and signs this one in.
router.post('/reset-password', asyncRoute(async (req, res) => {
  const password = String(req.body?.password ?? '')
  if (password.length < MIN_PASSWORD) {
    return res.status(400).json({ error: `Your new password must be at least ${MIN_PASSWORD} characters.` })
  }

  const reset = await findValidReset(req.body?.token)
  if (!reset) {
    return res.status(410).json({ error: 'This link has expired or was already used. Ask for a new one.' })
  }

  // claim the link first, so two tabs can't both use it
  const claimed = await passwordResetsCollection.deleteOne({ _id: reset._id })
  if (claimed.deletedCount === 0) {
    return res.status(410).json({ error: 'This link has expired or was already used. Ask for a new one.' })
  }

  const user = await usersCollection.findOneAndUpdate(
    { _id: reset.userId },
    {
      $set: { passwordHash: await bcrypt.hash(password, 12), updatedAt: new Date() },
      $inc: { sessionVersion: 1 }, // anyone signed in with the old password is signed out
    },
    { returnDocument: 'after' },
  )
  if (!user) return res.status(410).json({ error: 'This account no longer exists.' })

  await passwordResetsCollection.deleteMany({ userId: user._id })
  startSession(res, user)
  res.json({ user: toPublicUser(user) })
}))
