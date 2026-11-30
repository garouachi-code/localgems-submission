import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import { loadUser } from './auth.js'
import { router as authRouter } from './routes/auth.js'
import { router as accountRouter } from './routes/account.js'
import { router as spotsRouter } from './routes/spots.js'

const app = express()
// The frontend reaches the API through Vite's proxy (same origin), so the
// session cookie travels without any cross-origin cookie setup.
app.use(cors())
// room for a resized profile photo (~40 KB) on top of normal form data
app.use(express.json({ limit: '300kb' }))
app.use(cookieParser())
app.use(loadUser) // sets req.user (or null) on every request

app.use('/api/auth', authRouter)
app.use('/api/account', accountRouter)
app.use('/api/spots', spotsRouter)

// Last stop for errors thrown in route handlers.
app.use((error, req, res, next) => {
  console.error(error)
  if (res.headersSent) return next(error)
  res.status(500).json({ error: 'Something went wrong on the server.' })
})

const PORT = process.env.PORT || 4000
app.listen(PORT, () => {
  console.log(`LocalGems API running on http://localhost:${PORT}`)
})
