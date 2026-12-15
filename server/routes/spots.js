import { Router } from 'express'
import { ObjectId, Binary } from 'mongodb'
import { spotsCollection, usersCollection, ratingsCollection, commentsCollection, imagesCollection } from '../db.js'
import { requireAuth, asyncRoute, isAdmin } from '../auth.js'
import { removeSpots, removePhotos, imageIdFromUrl } from '../removal.js'
import { parsePhoto, parseLocation, toLatLng } from '../validation.js'

export const router = Router()

// Shape a spot for the browser, from the point of view of whoever is asking:
// - author: who shared it (null for the original seeded spots)
// - rating / ratingCount: the average of everyone's ratings (null when nobody has rated)
// - myRating: the stars this viewer gave it (null if they haven't)
// - isFavourite: whether *this* viewer saved it (favourites are per user)
// - canDelete: only the person who shared a gem may remove it
// - canEdit: the person who shared it, or a moderator (who can also fix the original gems)
function toClientSpot(doc, viewer, { authors, ratings, commentCounts, photoCounts }) {
  // isFavourite and rating are old fields some seeded documents may still carry
  const { _id, createdBy, location, isFavourite: _oldFavourite, rating: _oldRating, ...rest } = doc
  const id = _id.toString()
  const author = createdBy ? authors.get(createdBy.toString()) : null
  const score = ratings.get(id)

  return {
    id,
    ...rest,
    location: toLatLng(location), // { lat, lng }, or null when it isn't on the map
    author: author
      ? { id: author._id.toString(), username: author.username, displayName: author.displayName, avatar: author.avatar ?? null }
      : null,
    rating: score ? Math.round(score.average * 10) / 10 : null,
    ratingCount: score?.count ?? 0,
    myRating: score?.mine ?? null,
    commentCount: commentCounts.get(id) ?? 0,
    photoCount: photoCounts.get(id) ?? 0, // uploaded photos (the original gems' outside covers aren't counted)
    isFavourite: Boolean(viewer?.favourites?.some((favId) => favId.toString() === id)),
    canDelete: Boolean(viewer && createdBy && createdBy.equals(viewer._id)),
    canEdit: Boolean(viewer && ((createdBy && createdBy.equals(viewer._id)) || isAdmin(viewer))),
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

// How many gallery photos each spot has, in one query.
async function photoCountsFor(docs) {
  if (docs.length === 0) return new Map()
  const rows = await imagesCollection.aggregate([
    { $match: { spotId: { $in: docs.map((d) => d._id) } } },
    { $group: { _id: '$spotId', count: { $sum: 1 } } },
  ]).toArray()
  return new Map(rows.map((row) => [row._id.toString(), row.count]))
}

// How many comments (replies included) each spot has, in one query.
async function commentCountsFor(docs) {
  if (docs.length === 0) return new Map()
  const rows = await commentsCollection.aggregate([
    { $match: { spotId: { $in: docs.map((d) => d._id) } } },
    { $group: { _id: '$spotId', count: { $sum: 1 } } },
  ]).toArray()
  return new Map(rows.map((row) => [row._id.toString(), row.count]))
}

export async function shapeSpots(docs, viewer) {
  const [authors, ratings, commentCounts, photoCounts] = await Promise.all([
    authorsFor(docs), ratingsFor(docs, viewer), commentCountsFor(docs), photoCountsFor(docs),
  ])
  return docs.map((doc) => toClientSpot(doc, viewer, { authors, ratings, commentCounts, photoCounts }))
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

// The longest each written field may be.
const FIELD_MAX = { name: 80, neighbourhood: 60, emoji: 16, description: 600, address: 160, notes: 500, hours: 120, vibe: 30 }
const MENU_MAX = { items: 30, item: 100 }

const text = (value) => (typeof value === 'string' ? value.trim() : '')

// Reads a gem's written fields from a request, for adding and for editing,
// so both follow the same rules. Returns { fields } or { error }.
function readSpotFields(body) {
  const fields = {
    name: text(body?.name),
    neighbourhood: text(body?.neighbourhood),
    vibe: text(body?.vibe) || 'chill',
    emoji: text(body?.emoji) || '📍',
    description: text(body?.description),
    address: text(body?.address),
    notes: text(body?.notes),
    hours: text(body?.hours),
    menu: Array.isArray(body?.menu) ? body.menu.map(text).filter(Boolean) : [],
  }

  if (!fields.name || !fields.neighbourhood || !fields.description) {
    return { error: 'Please fill in name, neighbourhood and description.' }
  }
  for (const [field, max] of Object.entries(FIELD_MAX)) {
    if (fields[field].length > max) return { error: `The ${field} can be up to ${max} characters.` }
  }
  if (fields.menu.length > MENU_MAX.items || fields.menu.some((item) => item.length > MENU_MAX.item)) {
    return { error: `The menu can have up to ${MENU_MAX.items} lines of ${MENU_MAX.item} characters.` }
  }
  return { fields }
}

// Saves an uploaded photo for a gem; returns the URL the gem shows it from.
async function storePhoto(spotId, upload, userId) {
  const image = await imagesCollection.insertOne({
    spotId,
    data: new Binary(upload.buffer),
    contentType: upload.contentType,
    size: upload.buffer.length,
    createdBy: userId,
    createdAt: new Date(),
  })
  return `/api/images/${image.insertedId}`
}

// POST /api/spots — add a new spot (signed-in users only; linked to its author).
// An optional `photo` (a data URL, already resized by the browser) is stored in
// the images collection and becomes the spot's imageUrl.
// An optional `rating` is saved as the author's own first rating.
router.post('/', requireAuth, asyncRoute(async (req, res) => {
  const { fields, error } = readSpotFields(req.body)
  if (error) return res.status(400).json({ error })

  const place = parseLocation(req.body.location)
  if (place.error) {
    return res.status(400).json({ error: place.error })
  }

  const upload = req.body.photo ? parsePhoto(req.body.photo) : null
  if (upload?.error) {
    return res.status(400).json({ error: upload.error })
  }

  const { rating } = req.body
  const hasRating = rating !== undefined && rating !== null && rating !== ''
  const stars = hasRating ? parseStars(rating) : null
  if (hasRating && stars === null) {
    return res.status(400).json({ error: 'rating must be a whole number of stars from 1 to 5' })
  }

  const spotId = new ObjectId()
  const imageUrl = upload ? await storePhoto(spotId, upload, req.user._id) : ''

  const spot = {
    _id: spotId,
    ...fields,
    imageUrl,
    ...(place.location && { location: place.location }),
    isFeatured: false,
    createdBy: req.user._id,
    createdAt: new Date(),
  }

  try {
    await spotsCollection.insertOne(spot)
  } catch (error) {
    await imagesCollection.deleteMany({ spotId }) // don't leave an orphaned photo behind
    throw error
  }

  if (stars !== null) {
    const now = new Date()
    await ratingsCollection.insertOne({ spotId: spot._id, userId: req.user._id, stars, createdAt: now, updatedAt: now })
  }

  const [shaped] = await shapeSpots([spot], req.user)
  res.status(201).json(shaped)
}))

// PATCH /api/spots/:id — change a gem (the person who shared it, or a moderator).
// Takes the same written fields as adding one, plus:
//   location: { lat, lng } to move the pin, or null to take it off the map
//   photo: a new photo (data URL) to replace the old one
//   removePhoto: true to show the emoji instead
// Ratings, comments and favourites stay as they are.
router.patch('/:id', requireAuth, asyncRoute(async (req, res) => {
  const spotId = parseId(req, res)
  if (!spotId) return

  const spot = await spotsCollection.findOne({ _id: spotId })
  if (!spot) return res.status(404).json({ error: 'spot not found' })
  const isOwner = spot.createdBy?.equals(req.user._id)
  if (!isOwner && !isAdmin(req.user)) {
    return res.status(403).json({ error: 'Only the person who shared this gem can edit it.' })
  }

  const { fields, error } = readSpotFields(req.body)
  if (error) return res.status(400).json({ error })

  const place = parseLocation(req.body.location)
  if (place.error) return res.status(400).json({ error: place.error })

  const upload = req.body.photo ? parsePhoto(req.body.photo) : null
  if (upload?.error) return res.status(400).json({ error: upload.error })

  const set = { ...fields, editedAt: new Date() }
  const unset = {}
  if (place.location) set.location = place.location
  else unset.location = ''

  // a new cover or none: the old cover goes, if it was the owner's own upload.
  // A visitor's photo that had been chosen as the cover stays in the gallery.
  const replacingPhoto = Boolean(upload) || req.body.removePhoto === true
  const oldCoverId = replacingPhoto ? imageIdFromUrl(spot.imageUrl) : null
  let newImageUrl = null
  if (upload) {
    newImageUrl = await storePhoto(spotId, upload, req.user._id)
    set.imageUrl = newImageUrl
  } else if (req.body.removePhoto === true) {
    set.imageUrl = ''
  }

  try {
    await spotsCollection.updateOne(
      { _id: spotId },
      { $set: set, ...(Object.keys(unset).length > 0 && { $unset: unset }) },
    )
  } catch (error) {
    if (newImageUrl) await imagesCollection.deleteOne({ _id: imageIdFromUrl(newImageUrl) })
    throw error
  }

  if (oldCoverId) {
    const oldCover = await imagesCollection.findOne({ _id: oldCoverId }, { projection: { createdBy: 1 } })
    if (oldCover && spot.createdBy && oldCover.createdBy?.equals(spot.createdBy)) {
      await removePhotos([oldCoverId])
    }
  }

  const updated = await spotsCollection.findOne({ _id: spotId })
  const [shaped] = await shapeSpots([updated], req.user)
  res.json(shaped)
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

  await removeSpots([spotId])
  res.status(204).end()
}))
