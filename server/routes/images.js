import { Router } from 'express'
import { imagesCollection } from '../db.js'
import { asyncRoute } from '../auth.js'
import { toObjectId } from '../utils.js'

export const router = Router()

// GET /api/images/:id — the photo bytes for a gem (open to everyone).
// A photo never changes once uploaded (a new one gets a new id), so browsers
// may cache it for a year.
router.get('/:id', asyncRoute(async (req, res) => {
  const imageId = toObjectId(req.params.id)
  const image = imageId && await imagesCollection.findOne({ _id: imageId })
  if (!image) return res.status(404).end()

  res.set({
    'Content-Type': image.contentType,
    'Content-Length': image.size,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(image.data.buffer)
}))
