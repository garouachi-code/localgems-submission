import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { loadUser } from './auth.js'
import {
  corsOptions, sameOriginWrites, writeLimiter, loginLimiter, accountLoginLimiter,
  registerLimiter, passwordCheckLimiter, createSpotLimiter, reportLimiter,
  forgotPasswordLimiter, forgotPasswordEmailLimiter, resetPasswordLimiter, photoUploadLimiter,
} from './security.js'
import { router as authRouter } from './routes/auth.js'
import { router as accountRouter } from './routes/account.js'
import { router as spotsRouter } from './routes/spots.js'
import { router as commentsRouter } from './routes/comments.js'
import { router as imagesRouter } from './routes/images.js'
import { router as reportsRouter } from './routes/reports.js'
import { router as usersRouter } from './routes/users.js'
import { router as passwordResetRouter } from './routes/passwordReset.js'
import { router as photosRouter } from './routes/photos.js'
import { router as feedRouter } from './routes/feed.js'

const app = express()

// Behind a hosting proxy (Render, Railway, nginx…) set TRUST_PROXY=1 so the
// rate limits see each visitor's real IP address instead of the proxy's.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY)

// Security headers on every response (no MIME sniffing, no framing, HSTS, …).
// Photos may be shown by pages on the same site.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }))

// The frontend reaches the API through Vite's proxy (same origin), so the
// session cookie travels without any cross-origin cookie setup. CORS only lets
// our own site's pages read answers; everyone else is refused.
app.use(cors(corsOptions))

// Changes must come from our own pages (CSRF), and not too many too fast.
app.use('/api', sameOriginWrites, writeLimiter)
app.post('/api/auth/login', loginLimiter)
app.post('/api/auth/register', registerLimiter)
app.post('/api/spots', createSpotLimiter)
app.post('/api/reports', reportLimiter)
app.post('/api/spots/:id/photos', photoUploadLimiter)
app.post('/api/auth/forgot-password', forgotPasswordLimiter)
app.post('/api/auth/reset-password', resetPasswordLimiter)
app.post('/api/auth/reset-password/check', resetPasswordLimiter)
app.patch('/api/account/email', passwordCheckLimiter)
app.patch('/api/account/password', passwordCheckLimiter)
app.delete('/api/account', passwordCheckLimiter)

// A new gem can carry its photo (resized in the browser, up to ~1.4 MB as
// base64), so only that request gets the bigger limit. Everything else keeps
// room for a resized profile photo (~40 KB) on top of normal form data.
app.post('/api/spots', express.json({ limit: '1600kb' }))
app.patch('/api/spots/:id', express.json({ limit: '1600kb' })) // editing may swap the photo
app.post('/api/spots/:id/photos', express.json({ limit: '1600kb' })) // a gallery photo
app.use(express.json({ limit: '300kb' }))
app.use(cookieParser())
// per-account login limit needs the parsed body (the identifier)
app.post('/api/auth/login', accountLoginLimiter)
app.post('/api/auth/forgot-password', forgotPasswordEmailLimiter)
app.use(loadUser) // sets req.user (or null) on every request

app.use('/api/auth', authRouter)
app.use('/api/auth', passwordResetRouter) // forgot-password, reset-password
app.use('/api/account', accountRouter)
app.use('/api/spots', spotsRouter)
app.use('/api/images', imagesRouter)
app.use('/api/reports', reportsRouter)
app.use('/api/users', usersRouter) // public profiles
app.use('/api', feedRouter) // /api/feed, /api/likes/:type/:id
app.use('/api', photosRouter) // /api/spots/:id/photos, /api/spots/:id/cover, /api/photos/:id
app.use('/api', commentsRouter) // /api/spots/:id/comments and /api/comments/:id

// No route matched. This server only answers the API, so even an unknown
// address gets a JSON error (not Express's HTML page) the frontend can show.
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' })
})

// Last stop for errors thrown in route handlers or by the body parser.
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  // the body isn't valid JSON: the client's mistake, not the server's
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON body.' })
  }
  // any request (a photo, a long comment, a profile) over its size limit
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'That request is too large. If it includes a photo, please choose a smaller one.' })
  }
  // other client errors the body parser flags (e.g. an unsupported charset)
  if (error.expose && error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ error: error.message })
  }
  console.error(error)
  res.status(500).json({ error: 'Something went wrong on the server.' })
})

// Start the server and listen for requests (port 4000 by default).
const PORT = process.env.PORT || 4000
app.listen(PORT, () => {
  console.log(`LocalGems API running on http://localhost:${PORT}`)
})
