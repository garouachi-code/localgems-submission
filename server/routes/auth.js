import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { usersCollection } from '../db.js'
import { startSession, endSession, toPublicUser, asyncRoute, requireAuth } from '../auth.js'
import { USERNAME_RE, EMAIL_RE, MIN_PASSWORD, LIMITS, messageForDuplicate } from '../validation.js'

export const router = Router()

// Checked against when the account doesn't exist, so a wrong username takes as
// long to answer as a wrong password: timing can't reveal who has an account.
const DUMMY_HASH = await bcrypt.hash('not-a-real-password', 12)


// POST /api/auth/register — create an account and sign it in
router.post('/register', asyncRoute(async (req, res) => {
  const username = String(req.body.username ?? '').trim().toLowerCase()
  const email = String(req.body.email ?? '').trim().toLowerCase()
  const displayName = String(req.body.displayName ?? '').trim() || username
  const password = String(req.body.password ?? '')

  if (!USERNAME_RE.test(username)) {
    return res.status(400).json({ error: 'Username must be 3–20 characters: letters, numbers or _.' })
  }
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' })
  }
  if (password.length < MIN_PASSWORD) {
    return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD} characters.` })
  }
  if (displayName.length > LIMITS.displayName) {
    return res.status(400).json({ error: `Display name must be ${LIMITS.displayName} characters or fewer.` })
  }

  const user = {
    username,
    email,
    displayName,
    passwordHash: await bcrypt.hash(password, 12),
    bio: '',
    location: '',
    avatar: null,
    favourites: [],
    sessionVersion: 0,
    createdAt: new Date(),
  }

  try {
    const result = await usersCollection.insertOne(user)
    user._id = result.insertedId
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: messageForDuplicate(error) })
    }
    throw error
  }

  startSession(res, user)
  res.status(201).json({ user: toPublicUser(user) })
}))

// POST /api/auth/login — sign in with email or username + password
router.post('/login', asyncRoute(async (req, res) => {
  const identifier = String(req.body.identifier ?? '').trim().toLowerCase()
  const password = String(req.body.password ?? '')

  if (!identifier || !password) {
    return res.status(400).json({ error: 'Enter your email or username and your password.' })
  }

  const user = await usersCollection.findOne(
    identifier.includes('@') ? { email: identifier } : { username: identifier },
  )

  // Same message whether the account exists or not, so the form can't be used
  // to find out which emails are registered.
  const passwordOk = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH)
  if (!user || !passwordOk) {
    return res.status(401).json({ error: 'Wrong email/username or password.' })
  }

  // One device at a time: bumping sessionVersion ends the session on every
  // other device, so only the browser that just signed in stays signed in.
  const signedIn = await usersCollection.findOneAndUpdate(
    { _id: user._id },
    { $inc: { sessionVersion: 1 } },
    { returnDocument: 'after' },
  )
  if (!signedIn) return res.status(401).json({ error: 'Wrong email/username or password.' })

  startSession(res, signedIn)
  res.json({ user: toPublicUser(signedIn) })
}))

// Signs the account out on the server too: bumping sessionVersion makes every
// token issued so far stop working (see auth.js), so a copy of the cookie
// taken before logging out can't be replayed afterwards.
async function revokeSessions(user) {
  await usersCollection.updateOne({ _id: user._id }, { $inc: { sessionVersion: 1 } })
}

// POST /api/auth/logout — end the session. When someone is signed in, their
// token is also revoked server-side, not just deleted from this browser.
// (An account is only signed in on one device at a time, so this is the same
// as logout-all; signed-out visitors just get the cookie cleared.)
router.post('/logout', asyncRoute(async (req, res) => {
  if (req.user) await revokeSessions(req.user)
  endSession(res)
  res.status(204).end()
}))

// POST /api/auth/logout-all — end every session of this account, on every
// device (this one included), e.g. after signing in on a shared computer.
router.post('/logout-all', requireAuth, asyncRoute(async (req, res) => {
  await revokeSessions(req.user)
  endSession(res)
  res.status(204).end()
}))

// GET /api/auth/me — who is signed in (user is null for visitors)
router.get('/me', (req, res) => {
  res.json({ user: req.user ? toPublicUser(req.user) : null })
})
