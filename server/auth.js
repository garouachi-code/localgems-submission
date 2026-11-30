import jwt from 'jsonwebtoken'
import { ObjectId } from 'mongodb'
import { usersCollection } from './db.js'

const SECRET = process.env.JWT_SECRET
if (!SECRET || SECRET === 'change-me') {
  throw new Error('Missing JWT_SECRET in server/.env — see .env.example')
}

export const SESSION_COOKIE = 'lg_session'
const SESSION_DAYS = 7

const cookieOptions = {
  httpOnly: true, // page scripts can't read it, so an XSS bug can't steal the session
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
}

// The token carries the user's sessionVersion. Bumping that number in the
// database (on a password change) makes every older token stop working,
// which signs the account out on all other devices.
export function startSession(res, user) {
  const token = jwt.sign(
    { sub: user._id.toString(), v: user.sessionVersion ?? 0 },
    SECRET,
    { expiresIn: `${SESSION_DAYS}d` },
  )
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000 })
}

export function endSession(res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions)
}

// What the browser is allowed to see about a user: never the password hash.
export function toPublicUser(user) {
  return {
    id: user._id.toString(),
    username: user.username,
    displayName: user.displayName,
    email: user.email,
    bio: user.bio ?? '',
    location: user.location ?? '',
    avatar: user.avatar ?? null,
    createdAt: user.createdAt,
  }
}

// Runs on every request: if a valid session cookie is present, req.user is the
// signed-in user's document; otherwise req.user is null. Never rejects.
export async function loadUser(req, res, next) {
  req.user = null
  const token = req.cookies?.[SESSION_COOKIE]
  if (!token) return next()

  try {
    const { sub, v = 0 } = jwt.verify(token, SECRET)
    if (ObjectId.isValid(sub)) {
      const user = await usersCollection.findOne({ _id: new ObjectId(sub) })
      // a token from before the last password change no longer counts
      if (user && (user.sessionVersion ?? 0) === v) req.user = user
    }
    if (!req.user) endSession(res) // account deleted or session revoked: drop the cookie
  } catch {
    endSession(res) // expired or tampered token
  }
  next()
}

// Guard for routes that change data: 401 unless someone is signed in.
export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Please sign in to do that.' })
  }
  next()
}

// Express 4 doesn't catch errors thrown by async handlers; pass them to next()
// so the error middleware answers with a 500 instead of the request hanging.
export function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}
