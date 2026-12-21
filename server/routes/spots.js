import { Router } from 'express'
import { ObjectId, Binary } from 'mongodb'
import { spotsCollection, usersCollection, ratingsCollection, commentsCollection, imagesCollection } from '../db.js'
import { requireAuth, asyncRoute, isAdmin } from '../auth.js'
import { removeSpots, removePhotos, imageIdFromUrl } from '../removal.js'
import { parsePhoto, parseLocation, toLatLng, VIBES, SPOT_FIELD_MAX, MENU_MAX } from '../validation.js'
import { publicAuthor, authorsByIds, findSpotOr404 } from '../utils.js'

export const router = Router()

// Who may edit or remove a gem: the person who shared it, or a moderator
// (who can also fix or remove the original seeded gems, which have no owner).
function canManage(spot, user) {
  return Boolean(user && (spot.createdBy?.equals(user._id) || isAdmin(user)))
}

// Shape a spot for the browser, from the point of view of whoever is asking:
// - author: who shared it (null for the original seeded spots)
// - rating / ratingCount: the average of everyone's ratings (null when nobody has rated)
// - myRating: the stars this viewer gave it (null if they haven't)
// - isFavourite: whether *this* viewer saved it (favourites are per user)
// - canEdit / canDelete: see canManage
// - isMine: this viewer shared it (cards only offer the quick ✕ to the owner;
//   moderators remove other people's gems from the gem page)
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
    author: publicAuthor(author),
    rating: score ? Math.round(score.average * 10) / 10 : null,
    ratingCount: score?.count ?? 0,
    myRating: score?.mine ?? null,
    commentCount: commentCounts.get(id) ?? 0,
    photoCount: photoCounts.get(id) ?? 0, // uploaded photos (the original gems' outside covers aren't counted)
    isFavourite: Boolean(viewer?.favourites?.some((favId) => favId.toString() === id)),
    canDelete: canManage(doc, viewer),
    canEdit: canManage(doc, viewer),
    isMine: Boolean(createdBy && viewer && createdBy.toString() === viewer._id.toString()),
  }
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

// Turns database gems into what the browser gets (authors, ratings, counts…).
export async function shapeSpots(docs, viewer) {
  const [authors, ratings, commentCounts, photoCounts] = await Promise.all([
    authorsByIds(docs.map((d) => d.createdBy)), ratingsFor(docs, viewer), commentCountsFor(docs), photoCountsFor(docs),
  ])
  return docs.map((doc) => toClientSpot(doc, viewer, { authors, ratings, commentCounts, photoCounts }))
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

// GET /api/spots/near?lat=…&lng=…&km=5 — gems closest to a point, nearest
// first, each with its distance. Uses the 2dsphere index on `location` ($geoNear
// must be the first stage and needs that index). Gems without a pin are left out.
router.get('/near', asyncRoute(async (req, res) => {
  const lat = Number(req.query.lat)
  const lng = Number(req.query.lng)
  const km = Math.min(Math.max(Number(req.query.km) || 5, 0.1), 50)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return res.status(400).json({ error: 'lat and lng must be valid coordinates.' })
  }
  const docs = await spotsCollection.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [lng, lat] }, // GeoJSON order: longitude first
        distanceField: 'distanceMeters',
        maxDistance: km * 1000,
        spherical: true,
      },
    },
    { $limit: 20 },
  ]).toArray()
  const shaped = await shapeSpots(docs, req.user)
  res.json(shaped.map((spot, i) => ({ ...spot, distanceMeters: Math.round(docs[i].distanceMeters) })))
}))

// GET /api/spots/:id — one gem, in the same shape as an item of the list
// (open to everyone). 404 when the id is malformed or the gem is gone.
router.get('/:id', asyncRoute(async (req, res) => {
  const spot = await findSpotOr404(req, res)
  if (!spot) return
  const [shaped] = await shapeSpots([spot], req.user)
  res.json(shaped)
}))

// A gem's written fields. Lengths and vibes come from validation.js, which the
// database validator (schemas.js) uses too.
const TEXT_FIELDS = ['name', 'neighbourhood', 'vibe', 'emoji', 'description', 'address', 'notes', 'hours']
const REQUIRED_FIELDS = ['name', 'neighbourhood', 'description']
const FALLBACK = { vibe: 'chill', emoji: '📍' } // what an empty vibe or emoji becomes

// Trimmed text, or "" when the value isn't a string.
const text = (value) => (typeof value === 'string' ? value.trim() : '')

// Reads a gem's written fields from a request body, so adding and editing
// follow the same rules. Returns { fields } or { error }.
// - Adding: every field is read; the ones left out get their default.
// - Editing (partial): only the fields present in the body are read, checked
//   and returned, so PATCH { "hours": "9–17" } changes the hours and keeps
//   everything else as it was.
function readSpotFields(body, { partial = false } = {}) {
  const source = body && typeof body === 'object' ? body : {}
  const sent = (field) => !partial || Object.hasOwn(source, field)

  const fields = {}
  for (const field of TEXT_FIELDS) {
    if (sent(field)) fields[field] = text(source[field]) || FALLBACK[field] || ''
  }
  if (sent('menu')) {
    fields.menu = Array.isArray(source.menu) ? source.menu.map(text).filter(Boolean) : []
  }

  const empty = REQUIRED_FIELDS.filter((field) => field in fields && !fields[field])
  if (empty.length > 0) {
    return { error: partial ? `The ${empty[0]} can’t be empty.` : 'Please fill in name, neighbourhood and description.' }
  }
  if ('vibe' in fields && !VIBES.includes(fields.vibe)) {
    return { error: `The vibe must be one of: ${VIBES.join(', ')}.` }
  }
  for (const [field, max] of Object.entries(SPOT_FIELD_MAX)) {
    if (fields[field]?.length > max) return { error: `The ${field} can be up to ${max} characters.` }
  }
  if (fields.menu && (fields.menu.length > MENU_MAX.items || fields.menu.some((item) => item.length > MENU_MAX.item))) {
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
// A true partial update: only the fields in the body are checked and changed;
// anything left out keeps its value. Takes the written fields of adding one, plus:
//   location: { lat, lng } to move the pin, or null to take it off the map
//   photo: a new photo (data URL) to replace the old one
//   removePhoto: true to show the emoji instead
// Ratings, comments and favourites stay as they are.
router.patch('/:id', requireAuth, asyncRoute(async (req, res) => {
  const spot = await findSpotOr404(req, res)
  if (!spot) return
  if (!canManage(spot, req.user)) {
    return res.status(403).json({ error: 'Only the person who shared this gem, or a moderator, can edit it.' })
  }

  const body = req.body ?? {}
  const { fields, error } = readSpotFields(body, { partial: true })
  if (error) return res.status(400).json({ error })

  const set = { ...fields }
  const unset = {}
  if (Object.hasOwn(body, 'location')) {
    const place = parseLocation(body.location)
    if (place.error) return res.status(400).json({ error: place.error })
    if (place.location) set.location = place.location
    else unset.location = ''
  }

  const upload = body.photo ? parsePhoto(body.photo) : null
  if (upload?.error) return res.status(400).json({ error: upload.error })
  const removingPhoto = !upload && body.removePhoto === true

  // nothing to change: answer with the gem as it is, without marking it edited
  if (Object.keys(set).length === 0 && Object.keys(unset).length === 0 && !upload && !removingPhoto) {
    const [shaped] = await shapeSpots([spot], req.user)
    return res.json(shaped)
  }
  set.editedAt = new Date()

  // a new cover or none: the old cover goes, if it was the owner's own upload.
  // A visitor's photo that had been chosen as the cover stays in the gallery.
  const oldCoverId = upload || removingPhoto ? imageIdFromUrl(spot.imageUrl) : null
  let newImageUrl = null
  if (upload) {
    newImageUrl = await storePhoto(spot._id, upload, req.user._id)
    set.imageUrl = newImageUrl
  } else if (removingPhoto) {
    set.imageUrl = ''
  }

  try {
    await spotsCollection.updateOne(
      { _id: spot._id },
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

  const updated = await spotsCollection.findOne({ _id: spot._id })
  const [shaped] = await shapeSpots([updated], req.user)
  res.json(shaped)
}))

// PUT /api/spots/:id/rating — give or change your rating ({ stars: 1–5 })
router.put('/:id/rating', requireAuth, asyncRoute(async (req, res) => {
  const spot = await findSpotOr404(req, res)
  if (!spot) return

  const stars = parseStars(req.body?.stars)
  if (stars === null) {
    return res.status(400).json({ error: 'Choose between 1 and 5 stars.' })
  }

  const now = new Date()
  await ratingsCollection.updateOne(
    { spotId: spot._id, userId: req.user._id },
    { $set: { stars, updatedAt: now }, $setOnInsert: { createdAt: now } },
    { upsert: true },
  )

  const [shaped] = await shapeSpots([spot], req.user)
  res.json(shaped)
}))

// DELETE /api/spots/:id/rating — take your rating back
router.delete('/:id/rating', requireAuth, asyncRoute(async (req, res) => {
  const spot = await findSpotOr404(req, res)
  if (!spot) return

  await ratingsCollection.deleteOne({ spotId: spot._id, userId: req.user._id })
  const [shaped] = await shapeSpots([spot], req.user)
  res.json(shaped)
}))

// PATCH /api/spots/:id/favourite — toggle this spot in the signed-in user's favourites
router.patch('/:id/favourite', requireAuth, asyncRoute(async (req, res) => {
  const spot = await findSpotOr404(req, res)
  if (!spot) return

  const alreadySaved = req.user.favourites?.some((favId) => favId.equals(spot._id))
  const updatedUser = await usersCollection.findOneAndUpdate(
    { _id: req.user._id },
    alreadySaved ? { $pull: { favourites: spot._id } } : { $addToSet: { favourites: spot._id } },
    { returnDocument: 'after' },
  )

  const [shaped] = await shapeSpots([spot], updatedUser)
  res.json(shaped)
}))

// DELETE /api/spots/:id — remove a gem: the person who shared it, or a
// moderator. Its ratings, comments, photos, likes, reports and places in
// favourites go with it: the same cascade the moderation queue uses (removal.js).
router.delete('/:id', requireAuth, asyncRoute(async (req, res) => {
  const spot = await findSpotOr404(req, res, { createdBy: 1 })
  if (!spot) return
  if (!canManage(spot, req.user)) {
    return res.status(403).json({ error: 'Only the person who shared this gem, or a moderator, can remove it.' })
  }

  await removeSpots([spot._id])
  res.status(204).end()
}))
