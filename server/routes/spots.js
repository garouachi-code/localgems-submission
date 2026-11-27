import { Router } from 'express'
import { ObjectId } from 'mongodb'
import { spotsCollection } from '../db.js'

export const router = Router()

function toClientSpot(doc) {
  const { _id, ...rest } = doc
  return { id: _id.toString(), ...rest }
}

// GET /api/spots — list every spot
router.get('/', async (req, res) => {
  const docs = await spotsCollection.find().toArray()
  res.json(docs.map(toClientSpot))
})

// POST /api/spots — add a new spot
router.post('/', async (req, res) => {
  const { name, neighbourhood, vibe, emoji, description, imageUrl, address, notes, menu, rating, hours } = req.body

  if (!name?.trim() || !neighbourhood?.trim() || !description?.trim()) {
    return res.status(400).json({ error: 'name, neighbourhood and description are required' })
  }

  if (imageUrl?.trim() && !/^https?:\/\//i.test(imageUrl.trim())) {
    return res.status(400).json({ error: 'imageUrl must start with http:// or https://' })
  }

  const parsedRating = Number(rating)
  if (rating !== undefined && rating !== '' && (Number.isNaN(parsedRating) || parsedRating < 0 || parsedRating > 5)) {
    return res.status(400).json({ error: 'rating must be a number between 0 and 5' })
  }

  const spot = {
    name: name.trim(),
    neighbourhood: neighbourhood.trim(),
    vibe: vibe || 'chill',
    emoji: emoji?.trim() || '📍',
    description: description.trim(),
    imageUrl: imageUrl?.trim() || '',
    address: address?.trim() || '',
    notes: notes?.trim() || '',
    menu: Array.isArray(menu) ? menu.filter((item) => item.trim()) : [],
    rating: rating !== undefined && rating !== '' ? parsedRating : null,
    hours: hours?.trim() || '',
    isFeatured: false,
    isFavourite: false,
  }

  const result = await spotsCollection.insertOne(spot)
  res.status(201).json(toClientSpot({ _id: result.insertedId, ...spot }))
})

// PATCH /api/spots/:id/favourite — toggle favourite
router.patch('/:id/favourite', async (req, res) => {
  const spot = await spotsCollection.findOne({ _id: new ObjectId(req.params.id) })
  if (!spot) return res.status(404).json({ error: 'spot not found' })

  await spotsCollection.updateOne(
    { _id: spot._id },
    { $set: { isFavourite: !spot.isFavourite } }
  )
  res.json(toClientSpot({ ...spot, isFavourite: !spot.isFavourite }))
})

// DELETE /api/spots/:id — remove a spot
router.delete('/:id', async (req, res) => {
  const result = await spotsCollection.deleteOne({ _id: new ObjectId(req.params.id) })
  if (result.deletedCount === 0) return res.status(404).json({ error: 'spot not found' })
  res.status(204).end()
})
