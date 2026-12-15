import { Router } from 'express'
import { ObjectId, Binary } from 'mongodb'
import { spotsCollection, usersCollection, imagesCollection } from '../db.js'
import { requireAuth, asyncRoute, isAdmin } from '../auth.js'
import { parsePhoto } from '../validation.js'
import { removePhotos, imageIdFromUrl } from '../removal.js'

export const router = Router()

// A gem's gallery: its cover plus photos visitors add. Photos live in the
// images collection ({ spotId, data, contentType, size, caption, createdBy,
// createdAt }); the cover is whichever one the gem's imageUrl points at.

export const CAPTION_MAX = 140
const PER_PERSON_PER_GEM = 12
const PER_GEM = 60

const toObjectId = (value) => (typeof value === 'string' && ObjectId.isValid(value) ? new ObjectId(value) : null)
const WITHOUT_BYTES = { projection: { data: 0 } }

// Who may take a photo down: whoever added it, the gem's owner, a moderator.
function canRemove(photo, spot, viewer) {
  if (!viewer) return false
  return photo.createdBy?.equals(viewer._id) || spot.createdBy?.equals(viewer._id) || isAdmin(viewer)
}
// Who may choose the cover: the gem's owner or a moderator.
const canChooseCover = (spot, viewer) => Boolean(viewer && (spot.createdBy?.equals(viewer._id) || isAdmin(viewer)))

async function findSpot(req, res) {
  const spotId = toObjectId(req.params.id)
  const spot = spotId && await spotsCollection.findOne({ _id: spotId }, { projection: { createdBy: 1, imageUrl: 1 } })
  if (!spot) res.status(404).json({ error: 'That gem no longer exists.' })
  return spot
}

// One photo, from the point of view of whoever is asking.
function toClientPhoto(doc, spot, viewer, authors) {
  const author = doc.createdBy ? authors.get(doc.createdBy.toString()) : null
  const url = `/api/images/${doc._id}`
  return {
    id: doc._id.toString(),
    url,
    caption: doc.caption ?? '',
    createdAt: doc.createdAt,
    author: author
      ? { id: author._id.toString(), username: author.username, displayName: author.displayName, avatar: author.avatar ?? null }
      : null,
    isCover: spot.imageUrl === url,
    isOwn: Boolean(viewer && doc.createdBy?.equals(viewer._id)),
    canDelete: canRemove(doc, spot, viewer),
    canMakeCover: canChooseCover(spot, viewer) && spot.imageUrl !== url,
  }
}

async function authorsOf(docs) {
  const ids = [...new Set(docs.filter((d) => d.createdBy).map((d) => d.createdBy.toString()))].map((id) => new ObjectId(id))
  if (ids.length === 0) return new Map()
  const users = await usersCollection.find({ _id: { $in: ids } }, { projection: { username: 1, displayName: 1, avatar: 1 } }).toArray()
  return new Map(users.map((u) => [u._id.toString(), u]))
}

// GET /api/spots/:id/photos — the gallery, cover first, then oldest to newest.
// The original gems' covers live elsewhere on the web; they come first too.
router.get('/spots/:id/photos', asyncRoute(async (req, res) => {
  const spot = await findSpot(req, res)
  if (!spot) return

  const docs = await imagesCollection.find({ spotId: spot._id }, WITHOUT_BYTES).sort({ createdAt: 1 }).toArray()
  const authors = await authorsOf(docs)
  const photos = docs.map((doc) => toClientPhoto(doc, spot, req.user, authors))
  photos.sort((a, b) => Number(b.isCover) - Number(a.isCover))

  if (spot.imageUrl && !imageIdFromUrl(spot.imageUrl)) {
    photos.unshift({
      id: null, url: spot.imageUrl, caption: '', createdAt: null, author: null,
      isCover: true, isOwn: false, canDelete: false, canMakeCover: false,
    })
  }

  res.json({ photos, canAdd: Boolean(req.user) })
}))

// POST /api/spots/:id/photos — { photo (data URL, resized by the browser), caption? }
// A gem with no picture yet takes the first photo anyone adds as its cover.
router.post('/spots/:id/photos', requireAuth, asyncRoute(async (req, res) => {
  const spot = await findSpot(req, res)
  if (!spot) return

  const upload = parsePhoto(req.body?.photo)
  if (upload.error) return res.status(400).json({ error: upload.error })

  const caption = String(req.body?.caption ?? '').trim()
  if (caption.length > CAPTION_MAX) {
    return res.status(400).json({ error: `Captions can be up to ${CAPTION_MAX} characters.` })
  }

  const [mine, all] = await Promise.all([
    imagesCollection.countDocuments({ spotId: spot._id, createdBy: req.user._id }),
    imagesCollection.countDocuments({ spotId: spot._id }),
  ])
  if (mine >= PER_PERSON_PER_GEM) {
    return res.status(400).json({ error: `You’ve added ${PER_PERSON_PER_GEM} photos to this gem, the most one person can.` })
  }
  if (all >= PER_GEM) {
    return res.status(400).json({ error: 'This gem’s gallery is full.' })
  }

  const doc = {
    spotId: spot._id,
    data: new Binary(upload.buffer),
    contentType: upload.contentType,
    size: upload.buffer.length,
    caption,
    createdBy: req.user._id,
    createdAt: new Date(),
  }
  const result = await imagesCollection.insertOne(doc)
  doc._id = result.insertedId

  let becameCover = false
  if (!spot.imageUrl) {
    const url = `/api/images/${doc._id}`
    // only if still empty: two people adding at once can't both become the cover
    const updated = await spotsCollection.updateOne({ _id: spot._id, imageUrl: { $in: ['', null] } }, { $set: { imageUrl: url } })
    if (updated.modifiedCount === 1) {
      spot.imageUrl = url
      becameCover = true
    }
  }

  delete doc.data
  const authors = new Map([[req.user._id.toString(), req.user]])
  res.status(201).json({ photo: toClientPhoto(doc, spot, req.user, authors), becameCover })
}))

// DELETE /api/photos/:id — whoever added it, the gem's owner, or a moderator.
router.delete('/photos/:id', requireAuth, asyncRoute(async (req, res) => {
  const photoId = toObjectId(req.params.id)
  const photo = photoId && await imagesCollection.findOne({ _id: photoId }, WITHOUT_BYTES)
  if (!photo) return res.status(404).json({ error: 'That photo is already gone.' })

  const spot = await spotsCollection.findOne({ _id: photo.spotId }, { projection: { createdBy: 1, imageUrl: 1 } })
  if (!spot || !canRemove(photo, spot, req.user)) {
    return res.status(403).json({ error: 'You can only remove photos you added, or photos of your own gem.' })
  }

  await removePhotos([photoId])
  res.json({ removed: true, wasCover: spot.imageUrl === `/api/images/${photoId}` })
}))

// PUT /api/spots/:id/cover — { photoId }: show this gallery photo as the gem's
// cover (the gem's owner or a moderator). The previous cover stays in the gallery.
router.put('/spots/:id/cover', requireAuth, asyncRoute(async (req, res) => {
  const spot = await findSpot(req, res)
  if (!spot) return
  if (!canChooseCover(spot, req.user)) {
    return res.status(403).json({ error: 'Only the person who shared this gem can choose its cover.' })
  }

  const photoId = toObjectId(req.body?.photoId)
  const photo = photoId && await imagesCollection.findOne({ _id: photoId, spotId: spot._id }, { projection: { _id: 1 } })
  if (!photo) return res.status(404).json({ error: 'That photo isn’t in this gem’s gallery.' })

  const imageUrl = `/api/images/${photoId}`
  await spotsCollection.updateOne({ _id: spot._id }, { $set: { imageUrl } })
  res.json({ imageUrl })
}))
