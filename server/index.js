import express from 'express'
import cors from 'cors'
import { router as spotsRouter } from './routes/spots.js'

const app = express()
app.use(cors())
app.use(express.json())

app.use('/api/spots', spotsRouter)

const PORT = process.env.PORT || 4000
app.listen(PORT, () => {
  console.log(`LocalGems API running on http://localhost:${PORT}`)
})
