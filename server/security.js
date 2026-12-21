import { rateLimit } from 'express-rate-limit'

// ---------------------------------------------------------------- origins
// Which websites may talk to this API from a browser. In development that's
// Vite's dev server; in production set ALLOWED_ORIGINS in .env, e.g.
//   ALLOWED_ORIGINS=https://localgems.example
// (comma-separated for several). The API's own host is always allowed.
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean)

// True when the request comes from a website we trust.
function isAllowedOrigin(origin, req) {
  if (allowedOrigins.includes(origin)) return true
  try {
    return new URL(origin).host === req.get('host') // same origin as the API itself
  } catch {
    return false
  }
}

// CORS: only our own site may read the API's answers from a browser.
export const corsOptions = {
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)),
  credentials: true,
}

// ------------------------------------------------------------------ CSRF
// Cross-site request forgery: another website quietly making a visitor's
// browser send a request here, with their session cookie attached. The
// SameSite=Strict cookie already stops that in modern browsers; this check is
// the second lock. Any request that changes data must come from our own pages,
// which browsers prove with the Sec-Fetch-Site and Origin headers.
// Tools without a browser (curl, tests) send neither and aren't affected:
// CSRF needs a victim's browser.
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

// Blocks data-changing requests (POST, PATCH…) sent from other websites.
export function sameOriginWrites(req, res, next) {
  if (!UNSAFE_METHODS.has(req.method)) return next()

  const site = req.get('sec-fetch-site') // set by the browser, pages can't fake it
  const origin = req.get('origin')

  if (site === 'same-origin' || site === 'none') return next()
  if (origin && isAllowedOrigin(origin, req)) return next()
  if (!site && !origin) return next()

  return res.status(403).json({ error: 'This request came from another website and was blocked.' })
}

// ----------------------------------------------------------- rate limits
// Counted per IP address. Answers 429 with a JSON message the frontend shows
// like any other error, plus a RateLimit header saying when to retry.
function limiter({ minutes, limit, message, ...rest }) {
  return rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: message },
    ...rest,
  })
}

// Password guessing: 10 wrong passwords per 15 minutes from one address.
// Successful sign-ins don't count.
export const loginLimiter = limiter({
  minutes: 15,
  limit: 10,
  skipSuccessfulRequests: true,
  message: 'Too many sign-in attempts. Please wait 15 minutes and try again.',
})

// ...and 20 wrong passwords per hour for one account, from anywhere, so a
// botnet can't spread guesses across many addresses.
export const accountLoginLimiter = limiter({
  minutes: 60,
  limit: 20,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `account:${String(req.body?.identifier ?? '').trim().toLowerCase()}`,
  message: 'Too many sign-in attempts for this account. Please wait an hour or reset your password.',
})

// New accounts: 5 per hour from one address.
export const registerLimiter = limiter({
  minutes: 60,
  limit: 5,
  message: 'Too many new accounts from this network. Please try again later.',
})

// Checking the current password (email/password change, deleting the account).
export const passwordCheckLimiter = limiter({
  minutes: 15,
  limit: 10,
  skipSuccessfulRequests: true,
  message: 'Too many attempts. Please wait 15 minutes and try again.',
})

// New gems carry photos of up to ~1 MB: 20 per hour.
export const createSpotLimiter = limiter({
  minutes: 60,
  limit: 20,
  message: 'You’ve shared a lot of gems in a short time. Please try again in a little while.',
})

// Forgotten passwords: 5 requests per 15 minutes from one address…
export const forgotPasswordLimiter = limiter({
  minutes: 15,
  limit: 5,
  message: 'Too many reset requests. Please wait 15 minutes and try again.',
})

// …and 3 emails an hour to any one address, so nobody's inbox can be flooded.
export const forgotPasswordEmailLimiter = limiter({
  minutes: 60,
  limit: 3,
  keyGenerator: (req) => `reset:${String(req.body?.email ?? '').trim().toLowerCase()}`,
  message: 'We’ve already sent a few links to that address. Check your inbox (and spam), or try again in an hour.',
})

// Using a reset link: tokens can't be guessed, this just stops hammering.
export const resetPasswordLimiter = limiter({
  minutes: 15,
  limit: 15,
  message: 'Too many attempts. Please wait 15 minutes and try again.',
})

// Gallery photos (up to ~1 MB each): 30 per hour from one address.
export const photoUploadLimiter = limiter({
  minutes: 60,
  limit: 30,
  message: 'You’ve added a lot of photos in a short time. Please try again in a little while.',
})

// Reports: plenty for someone flagging real problems, not enough to flood
// the moderation queue.
export const reportLimiter = limiter({
  minutes: 60,
  limit: 20,
  message: 'You’ve sent a lot of reports in a short time. Please try again later.',
})

// Every other change (comments, likes, ratings, favourites): generous for
// people, a wall for scripts.
export const writeLimiter = limiter({
  minutes: 10,
  limit: 150,
  skip: (req) => !UNSAFE_METHODS.has(req.method),
  message: 'You’re going a little fast. Please wait a moment and try again.',
})
