import { Router } from 'express'
import { ObjectId } from 'mongodb'
import { spotsCollection, usersCollection, imagesCollection, likesCollection, commentsCollection } from '../db.js'
import { requireAuth, asyncRoute } from '../auth.js'
import { shapeSpots } from './spots.js'

export const router = Router()

// The feed: everything shared, newest first, one post at a time.
//   a "gem" post   — someone shared a new gem (its cover and description)
//   a "photo" post — someone added a photo to a gem's gallery
// The photo uploaded with a brand-new gem is part of that gem's post, not a second post.

const PAGE = 10
const MAX_PAGE = 24
const SAME_UPLOAD_MS = 2 * 60 * 1000 // a gem's own photo is stored moments after the gem
const WITHOUT_BYTES = { projection: { data: 0 } }
const LIKEABLE = { spot: spotsCollection, photo: imagesCollection }

const toObjectId = (value) => (typeof value === 'string' && ObjectId.isValid(value) ? new ObjectId(value) : null)
const newer = (a, b) => a.toHexString() > b.toHexString()
const createdAtOf = (doc) => doc.createdAt ?? doc._id.getTimestamp()

function isGemsOwnPhoto(photo, spot) {
  return Boolean(
    spot.createdBy && photo.createdBy?.equals(spot.createdBy)
      && Math.abs(createdAtOf(photo) - createdAtOf(spot)) < SAME_UPLOAD_MS,
  )
}

async function authorsOf(docs) {
  const ids = [...new Set(docs.filter((d) => d.createdBy).map((d) => d.createdBy.toString()))].map((id) => new ObjectId(id))
  if (ids.length === 0) return new Map()
  const users = await usersCollection.find({ _id: { $in: ids } }, { projection: { username: 1, displayName: 1, avatar: 1 } }).toArray()
  return new Map(users.map((u) => [u._id.toString(), {
    id: u._id.toString(), username: u.username, displayName: u.displayName, avatar: u.avatar ?? null,
  }]))
}

// Like counts, and whether the viewer liked each one, in one query.
async function likesFor(posts, viewer) {
  if (posts.length === 0) return new Map()
  const byType = (type) => posts.filter((p) => p.targetType === type).map((p) => p._id)
  const rows = await likesCollection.aggregate([
    {
      $match: {
        $or: [
          { targetType: 'spot', targetId: { $in: byType('spot') } },
          { targetType: 'photo', targetId: { $in: byType('photo') } },
        ],
      },
    },
    {
      $group: {
        _id: { type: '$targetType', id: '$targetId' },
        count: { $sum: 1 },
        liked: { $max: { $eq: ['$userId', viewer?._id ?? null] } },
      },
    },
  ]).toArray()
  return new Map(rows.map((row) => [`${row._id.type}:${row._id.id}`, row]))
}

// The latest few comments on each gem (not replies), oldest first, for the
// preview under a post. Full threads come from /api/spots/:id/comments.
const PREVIEW_COMMENTS = 2
async function previewCommentsFor(spotIds) {
  if (spotIds.length === 0) return new Map()
  const rows = await commentsCollection.aggregate([
    { $match: { spotId: { $in: spotIds }, parentId: null } },
    { $sort: { createdAt: -1 } },
    { $group: { _id: '$spotId', latest: { $push: { _id: '$_id', userId: '$userId', text: '$text', createdAt: '$createdAt' } } } },
    { $project: { latest: { $slice: ['$latest', PREVIEW_COMMENTS] } } },
  ]).toArray()
  const userIds = [...new Set(rows.flatMap((r) => r.latest.map((c) => c.userId.toString())))].map((id) => new ObjectId(id))
  const users = userIds.length === 0 ? [] : await usersCollection
    .find({ _id: { $in: userIds } }, { projection: { username: 1, displayName: 1, avatar: 1 } }).toArray()
  const byId = new Map(users.map((u) => [u._id.toString(), u]))
  return new Map(rows.map((row) => [row._id.toString(), row.latest.reverse().flatMap((c) => {
    const author = byId.get(c.userId.toString())
    if (!author) return []
    return [{
      id: c._id.toString(),
      text: c.text,
      createdAt: c.createdAt,
      author: { id: author._id.toString(), username: author.username, displayName: author.displayName, avatar: author.avatar ?? null },
    }]
  })]))
}

// GET /api/feed?before=<post id>&limit=10 — a page of posts, older than `before`.
// Answers { posts, nextCursor } — nextCursor is null at the end of the feed.
router.get('/feed', asyncRoute(async (req, res) => {
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || PAGE, 1), MAX_PAGE)
  const before = toObjectId(req.query.before)
  const range = before ? { _id: { $lt: before } } : {}

  // Gems and photos are read side by side. Some photos fold into their gem's
  // post, so read more of them; one extra of each says whether more exist.
  const photoBatch = limit * 2
  const [spotDocs, photoDocs] = await Promise.all([
    spotsCollection.find(range).sort({ _id: -1 }).limit(limit + 1).toArray(),
    imagesCollection.find(range, WITHOUT_BYTES).sort({ _id: -1 }).limit(photoBatch + 1).toArray(),
  ])
  const moreSpots = spotDocs.length > limit
  const morePhotos = photoDocs.length > photoBatch
  if (moreSpots) spotDocs.pop()
  if (morePhotos) photoDocs.pop()

  // Past the oldest item read from a source that has more, posts may be
  // missing: stop there, and the next page carries on from it.
  let floor = null
  if (moreSpots) floor = spotDocs.at(-1)._id
  if (morePhotos && (!floor || newer(photoDocs.at(-1)._id, floor))) floor = photoDocs.at(-1)._id

  // every gem a post points at: the new ones, and the ones the photos belong to
  const known = new Map(spotDocs.map((s) => [s._id.toString(), s]))
  const missing = [...new Set(photoDocs.map((p) => p.spotId?.toString()).filter((id) => id && !known.has(id)))]
  if (missing.length > 0) {
    const others = await spotsCollection.find({ _id: { $in: missing.map((id) => new ObjectId(id)) } }).toArray()
    for (const spot of others) known.set(spot._id.toString(), spot)
  }

  const candidates = [
    ...spotDocs.map((spot) => ({ _id: spot._id, targetType: 'spot', spot })),
    ...photoDocs
      .map((photo) => ({ _id: photo._id, targetType: 'photo', photo, spot: known.get(photo.spotId?.toString()) }))
      .filter(({ photo, spot }) => spot && !isGemsOwnPhoto(photo, spot)),
  ]
    .filter((post) => !floor || !newer(floor, post._id))
    .sort((a, b) => (newer(a._id, b._id) ? -1 : 1))

  const page = candidates.slice(0, limit)
  const hasMore = moreSpots || morePhotos || candidates.length > limit
  // nothing left on this page but more to read (every photo folded): resume at the floor
  const nextCursor = !hasMore ? null : (page.at(-1)?._id ?? floor).toString()

  const spotsUsed = [...new Map(page.map((p) => [p.spot._id.toString(), p.spot])).values()]
  const [shaped, authors, likes, previews] = await Promise.all([
    shapeSpots(spotsUsed, req.user),
    authorsOf([...spotsUsed, ...page.filter((p) => p.photo).map((p) => p.photo)]),
    likesFor(page, req.user),
    previewCommentsFor(spotsUsed.map((s) => s._id)),
  ])
  const shapedById = new Map(shaped.map((s) => [s.id, s]))

  const posts = page.map((post) => {
    const spot = shapedById.get(post.spot._id.toString())
    const like = likes.get(`${post.targetType}:${post._id}`)
    const source = post.photo ?? post.spot
    return {
      id: post._id.toString(),
      kind: post.photo ? 'photo' : 'gem',
      createdAt: createdAtOf(source),
      author: source.createdBy ? authors.get(source.createdBy.toString()) ?? null : null,
      imageUrl: post.photo ? `/api/images/${post._id}` : spot.imageUrl || '',
      caption: post.photo ? post.photo.caption ?? '' : spot.description ?? '',
      spot,
      likeCount: like?.count ?? 0,
      liked: Boolean(like?.liked),
      recentComments: previews.get(spot.id) ?? [],
    }
  })

  res.json({ posts, nextCursor })
}))

// PUT /api/likes/:type/:id — like a post; DELETE takes the like back.
// Both answer { liked, likeCount }.
async function setLike(req, res, liked) {
  const collection = LIKEABLE[req.params.type]
  const targetId = toObjectId(req.params.id)
  const target = collection && targetId && await collection.findOne({ _id: targetId }, { projection: { _id: 1 } })
  if (!target) return res.status(404).json({ error: 'That post no longer exists.' })

  const key = { targetType: req.params.type, targetId, userId: req.user._id }
  if (liked) {
    try {
      await likesCollection.updateOne(key, { $setOnInsert: { createdAt: new Date() } }, { upsert: true })
    } catch (error) {
      if (error.code !== 11000) throw error // a double tap racing itself: already liked
    }
  } else {
    await likesCollection.deleteOne(key)
  }
  const likeCount = await likesCollection.countDocuments({ targetType: key.targetType, targetId })
  res.json({ liked, likeCount })
}

router.put('/likes/:type/:id', requireAuth, asyncRoute((req, res) => setLike(req, res, true)))
router.delete('/likes/:type/:id', requireAuth, asyncRoute((req, res) => setLike(req, res, false)))
