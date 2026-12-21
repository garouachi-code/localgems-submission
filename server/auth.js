import jwt from 'jsonwebtoken'
import { usersCollection } from './db.js'
import { toObjectId } from './utils.js'

const SECRET = process.env.JWT_SECRET
if (!SECRET || SECRET === 'change-me') {
  throw new Error('Missing JWT_SECRET in server/.env — see .env.example')
}

const isProduction = process.env.NODE_ENV === 'production'

// In production the cookie's name starts with "__Host-": browsers then only
// accept it over HTTPS, for this exact host, with no Domain attribute, so a
// subdomain (or a page on plain http) can never plant or overwrite it.
// That prefix needs HTTPS, so local development keeps the plain name.
export const SESSION_COOKIE = isProduction ? '__Host-lg_session' : 'lg_session'

// How long a session lasts:
// - IDLE_DAYS: the cookie and token expire after this long without a visit.
// - RENEW_AFTER_HOURS: while you keep using the site, the token is quietly
//   re-issued (at most this often), so active people stay signed in.
// - MAX_DAYS: no matter how active, sign in again after this long.
const IDLE_DAYS = 7
const RENEW_AFTER_HOURS = 24
const MAX_DAYS = 30
const DAY_SECONDS = 24 * 60 * 60

const cookieOptions = {
  httpOnly: true, // page scripts can't read it, so an XSS bug can't steal the session
  // Strict: the browser never attaches it to a request started by another
  // website, not even a link click. Safe for this app: the page itself is
  // public, and the API calls it makes afterwards are same-site.
  sameSite: 'strict',
  secure: isProduction, // HTTPS only in production
  path: '/',
}

// The current time in seconds (what JWTs use).
const nowSeconds = () => Math.floor(Date.now() / 1000)

// The token carries the user's sessionVersion. Bumping that number in the
// database (on every sign-in, a password change, or "sign out everywhere") makes
// every older token stop working, which signs the account out on all other
// devices. An account is only ever signed in on one device at a time.
// `at` is when they actually signed in; it survives renewals so MAX_DAYS holds.
export function startSession(res, user, signedInAt = nowSeconds()) {
  const token = jwt.sign(
    { sub: user._id.toString(), v: user.sessionVersion ?? 0, at: signedInAt },
    SECRET,
    { algorithm: 'HS256', expiresIn: `${IDLE_DAYS}d` },
  )
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: IDLE_DAYS * DAY_SECONDS * 1000 })
}

// Signs the browser out by deleting the session cookie.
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
    isAdmin: isAdmin(user),
  }
}

// Admins review reports. Granted with `npm run make-admin <username>`.
export function isAdmin(user) {
  return user?.role === 'admin'
}

// Runs on every request: if a valid session cookie is present, req.user is the
// signed-in user's document; otherwise req.user is null. Never rejects.
export async function loadUser(req, res, next) {
  req.user = null
  const token = req.cookies?.[SESSION_COOKIE]
  if (!token) return next()

  let claims
  try {
    // only accept the algorithm we sign with: no "alg: none" or key-confusion tricks
    claims = jwt.verify(token, SECRET, { algorithms: ['HS256'] })
  } catch {
    endSession(res) // expired or tampered token
    return next()
  }

  try {
    const { sub, v = 0, iat } = claims
    const signedInAt = claims.at ?? iat // tokens from before this change have no `at`
    const tooOld = nowSeconds() - signedInAt > MAX_DAYS * DAY_SECONDS

    const userId = tooOld ? null : toObjectId(sub)
    if (userId) {
      const user = await usersCollection.findOne({ _id: userId })
      // a token from before the last password change or "sign out everywhere" no longer counts
      if (user && (user.sessionVersion ?? 0) === v) req.user = user
    }

    if (!req.user) {
      endSession(res) // too old, account deleted or session revoked: drop the cookie
    } else if (nowSeconds() - iat > RENEW_AFTER_HOURS * 60 * 60) {
      startSession(res, req.user, signedInAt) // still active: push the idle expiry back
    }
    next()
  } catch (error) {
    next(error) // a database problem, not a bad cookie: let the error handler answer
  }
}

// Guard for routes that change data: 401 unless someone is signed in.
export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Please sign in to do that.' })
  }
  next()
}

// Guard for moderation routes: 401 when signed out, 403 for everyone but admins.
export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in to do that.' })
  if (!isAdmin(req.user)) return res.status(403).json({ error: 'Only moderators can do that.' })
  next()
}

// Express 4 doesn't catch errors thrown by async handlers; pass them to next()
// so the error middleware answers with a 500 instead of the request hanging.
export function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}
