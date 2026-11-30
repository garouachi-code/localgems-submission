import { Router } from 'express'
import { ObjectId } from 'mongodb'
import { spotsCollection, usersCollection, ratingsCollection } from '../db.js'
import { requireAuth, asyncRoute } from '../auth.js'

export const router = Router()

// Shape a spot for the browser, from the point of view of whoever is asking:
// - author: who shared it (null for the original seeded spots)
// - rating / ratingCount: the average of everyone's ratings (null when nobody has rated)
// - myRating: the stars this viewer gave it (null if they haven't)
// - isFavourite: whether *this* viewer saved it (favourites are per user)
// - canDelete: only the person who shared a gem may remove it
function toClientSpot(doc, viewer, { authors, ratings }) {
  // isFavourite and rating are old fields some seeded documents may still carry
  const { _id, createdBy, isFavourite: _oldFavourite, rating: _oldRating, ...rest } = doc
  const id = _id.toString()
  const author = createdBy ? authors.get(createdBy.toString()) : null
  const score = ratings.get(id)

  return {
    id,
    ...rest,
    author: author
      ? { id: author._id.toString(), username: author.username, displayName: author.displayName, avatar: author.avatar ?? null }
      : null,
    rating: score ? Math.round(score.average * 10) / 10 : null,
    ratingCount: score?.count ?? 0,
    myRating: score?.mine ?? null,
    isFavourite: Boolean(viewer?.favourites?.some((favId) => favId.toString() === id)),
    canDelete: Boolean(viewer && createdBy && createdBy.equals(viewer._id)),
  }
}

// Look up the authors of a batch of spots in one query.
async function authorsFor(docs) {
  const ids = [...new Set(docs.filter((d) => d.createdBy).map((d) => d.createdBy.toString()))]
  if (ids.length === 0) return new Map()
  const authors = await usersCollection
    .find({ _id: { $in: ids.map((id) => new ObjectId(id)) } }, { projection: { username: 1, displayName: 1, avatar: 1 } })
    .toArray()
  return new Map(authors.map((a) => [a._id.toString(), a]))
}

// Average, count and the viewer's own stars for a batch of spots, in one query.
async function ratingsFor(docs, viewer) {
  if (docs.length === 0) return new Map()
  const rows = await ratingsCollection.aggregate([
    { $match: { spotId: { $in: docs.map((d) => d._id) } } },
    {
      $group: {
        _id: '$spotId',
        average: { $avg: '$stars' },
        count: { $sum: 1 },
        mine: { $max: { $cond: [{ $eq: ['$userId', viewer?._id ?? null] }, '$stars', null] } },
      },
    },
  ]).toArray()
  return new Map(rows.map((row) => [row._id.toString(), row]))
}

async function shapeSpots(docs, viewer) {
  const [authors, ratings] = await Promise.all([authorsFor(docs), ratingsFor(docs, viewer)])
  return docs.map((doc) => toClientSpot(doc, viewer, { authors, ratings }))
}

// 404 instead of a crash when the id in the URL isn't a valid ObjectId.
function parseId(req, res) {
  if (!ObjectId.isValid(req.params.id)) {
    res.status(404).json({ error: 'spot not found' })
    return null
  }
  return new ObjectId(req.params.id)
}

// Whole stars only: 1, 2, 3, 4 or 5.
function parseStars(value) {
  const stars = Number(value)
  return Number.isInteger(stars) && stars >= 1 && stars <= 5 ? stars : null
}

// GET /api/spots — list every spot (open to everyone)
router.get('/', asyncRoute(async (req, res) => {
  const docs = await spotsCollection.find().toArray()
  res.json(await shapeSpots(docs, req.user))
}))

// POST /api/spots — add a new spot (signed-in users only; linked to its author).
// An optional `rating` is saved as the author's own first rating.
router.post('/', requireAuth, asyncRoute(async (req, res) => {
  const { name, neighbourhood, vibe, emoji, description, imageUrl, address, notes, menu, rating, hours } = req.body

  if (!name?.trim() || !neighbourhood?.trim() || !description?.trim()) {
    return res.status(400).json({ error: 'name, neighbourhood and description are required' })
  }

  if (imageUrl?.trim() && !/^https?:\/\//i.test(imageUrl.trim())) {
    return res.status(400).json({ error: 'imageUrl must start with http:// or https://' })
  }

  const hasRating = rating !== undefined && rating !== null && rating !== ''
  const stars = hasRating ? parseStars(rating) : null
  if (hasRating && stars === null) {
    return res.status(400).json({ error: 'rating must be a whole number of stars from 1 to 5' })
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
    menu: Array.isArray(menu) ? menu.filter((item) => typeof item === 'string' && item.trim()) : [],
    hours: hours?.trim() || '',
    isFeatured: false,
    createdBy: req.user._id,
    createdAt: new Date(),
  }

  const result = await spotsCollection.insertOne(spot)
  spot._id = result.insertedId

  if (stars !== null) {
    const now = new Date()
    await ratingsCollection.insertOne({ spotId: spot._id, userId: req.user._id, stars, createdAt: now, updatedAt: now })
  }

  const [shaped] = await shapeSpots([spot], req.user)
  res.status(201).json(shaped)
}))

// PUT /api/spots/:id/rating — give or change your rating ({ stars: 1–5 })
router.put('/:id/rating', requireAuth, asyncRoute(async (req, res) => {
  const spotId = parseId(req, res)
  if (!spotId) return

  const stars = parseStars(req.body?.stars)
  if (stars === null) {
    return res.status(400).json({ error: 'Choose between 1 and 5 stars.' })
  }

  const spot = await spotsCollection.findOne({ _id: spotId })
  if (!spot) return res.status(404).json({ error: 'spot not found' })

  const now = new Date()
  await ratingsCollection.updateOne(
    { spotId, userId: req.user._id },
    { $set: { stars, updatedAt: now }, $setOnInsert: { createdAt: now } },
    { upsert: true },
  )

  const [shaped] = await shapeSpots([spot], req.user)
  res.json(shaped)
}))

// DELETE /api/spots/:id/rating — take your rating back
router.delete('/:id/rating', requireAuth, asyncRoute(async (req, res) => {
  const spotId = parseId(req, res)
  if (!spotId) return

  const spot = await spotsCollection.findOne({ _id: spotId })
  if (!spot) return res.status(404).json({ error: 'spot not found' })

  await ratingsCollection.deleteOne({ spotId, userId: req.user._id })
  const [shaped] = await shapeSpots([spot], req.user)
  res.json(shaped)
}))

// PATCH /api/spots/:id/favourite — toggle this spot in the signed-in user's favourites
router.patch('/:id/favourite', requireAuth, asyncRoute(async (req, res) => {
  const spotId = parseId(req, res)
  if (!spotId) return

  const spot = await spotsCollection.findOne({ _id: spotId })
  if (!spot) return res.status(404).json({ error: 'spot not found' })

  const alreadySaved = req.user.favourites?.some((favId) => favId.equals(spotId))
  const updatedUser = await usersCollection.findOneAndUpdate(
    { _id: req.user._id },
    alreadySaved ? { $pull: { favourites: spotId } } : { $addToSet: { favourites: spotId } },
    { returnDocument: 'after' },
  )

  const [shaped] = await shapeSpots([spot], updatedUser)
  res.json(shaped)
}))

// DELETE /api/spots/:id — remove a spot (only the person who shared it)
router.delete('/:id', requireAuth, asyncRoute(async (req, res) => {
  const spotId = parseId(req, res)
  if (!spotId) return

  const spot = await spotsCollection.findOne({ _id: spotId })
  if (!spot) return res.status(404).json({ error: 'spot not found' })
  if (!spot.createdBy?.equals(req.user._id)) {
    return res.status(403).json({ error: 'Only the person who shared this gem can remove it.' })
  }

  await spotsCollection.deleteOne({ _id: spotId })
  await ratingsCollection.deleteMany({ spotId })
  await usersCollection.updateMany({ favourites: spotId }, { $pull: { favourites: spotId } })
  res.status(204).end()
}))
