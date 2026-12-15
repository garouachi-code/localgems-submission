import { Router } from 'express'
import { ObjectId } from 'mongodb'
import { spotsCollection, usersCollection, commentsCollection, reportsCollection, imagesCollection } from '../db.js'
import { requireAuth, requireAdmin, asyncRoute } from '../auth.js'
import { removeSpots, removeComments, removePhotos } from '../removal.js'

export const router = Router()

// What someone may report each kind of content for. The browser shows the
// matching labels (localgems/src/data/reports.js); keep the two lists in step.
export const REPORT_REASONS = {
  spot: ['spam', 'offensive', 'misleading', 'closed', 'photo', 'other'],
  comment: ['spam', 'offensive', 'harassment', 'other'],
  photo: ['offensive', 'notthisplace', 'spam', 'other'],
}
export const REPORT_DETAILS_MAX = 300

const collections = { spot: spotsCollection, comment: commentsCollection, photo: imagesCollection }
const ownerField = { spot: 'createdBy', comment: 'userId', photo: 'createdBy' }

function toObjectId(value) {
  return typeof value === 'string' && ObjectId.isValid(value) ? new ObjectId(value) : null
}

// Reads { targetType, targetId } from the body and finds that gem or comment.
// Answers the request itself (and returns null) when something is off.
async function findTarget(req, res) {
  const { targetType } = req.body ?? {}
  const targetId = toObjectId(req.body?.targetId)
  if (!Object.hasOwn(collections, targetType ?? '') || !targetId) {
    res.status(400).json({ error: 'Say which gem or comment this is about.' })
    return null
  }
  // (never load a photo's bytes just to check it exists)
  const doc = await collections[targetType].findOne({ _id: targetId }, { projection: { data: 0 } })
  if (!doc) {
    res.status(404).json({ error: `That ${targetType === 'spot' ? 'gem' : targetType} no longer exists.` })
    return null
  }
  return { targetType, targetId, doc }
}

// POST /api/reports — { targetType, targetId, reason, details? } (signed-in users)
// Reporting the same thing twice is fine: the second time changes nothing.
router.post('/', requireAuth, asyncRoute(async (req, res) => {
  const target = await findTarget(req, res)
  if (!target) return
  const { targetType, targetId, doc } = target

  if (doc[ownerField[targetType]]?.equals(req.user._id)) {
    return res.status(403).json({ error: 'You can’t report something you shared yourself.' })
  }

  const reason = req.body?.reason
  if (!REPORT_REASONS[targetType].includes(reason)) {
    return res.status(400).json({ error: 'Choose what’s wrong.' })
  }
  const details = String(req.body?.details ?? '').trim()
  if (details.length > REPORT_DETAILS_MAX) {
    return res.status(400).json({ error: `Details can be up to ${REPORT_DETAILS_MAX} characters.` })
  }
  if (reason === 'other' && !details) {
    return res.status(400).json({ error: 'Tell us a little about what’s wrong.' })
  }

  let alreadyReported = false
  try {
    const result = await reportsCollection.updateOne(
      { targetType, targetId, reporterId: req.user._id },
      { $setOnInsert: { reason, details, status: 'open', createdAt: new Date() } },
      { upsert: true },
    )
    alreadyReported = result.upsertedCount === 0
  } catch (error) {
    if (error.code !== 11000) throw error
    alreadyReported = true // two clicks raced each other; the first one counted
  }

  res.status(alreadyReported ? 200 : 201).json({ alreadyReported })
}))

// ---------------------------------------------------------------- moderators

function publicAuthor(user) {
  return user
    ? { id: user._id.toString(), username: user.username, displayName: user.displayName, avatar: user.avatar ?? null }
    : null
}

async function byId(collection, ids, projection) {
  if (ids.length === 0) return new Map()
  const docs = await collection.find({ _id: { $in: ids } }, { projection }).toArray()
  return new Map(docs.map((doc) => [doc._id.toString(), doc]))
}

// GET /api/reports — the open queue, one entry per reported gem or comment,
// most-reported first. Reporters stay anonymous, even to moderators.
router.get('/', requireAdmin, asyncRoute(async (req, res) => {
  const groups = await reportsCollection.aggregate([
    { $match: { status: 'open' } },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: { targetType: '$targetType', targetId: '$targetId' },
        count: { $sum: 1 },
        reasons: { $push: '$reason' },
        notes: { $push: { reason: '$reason', details: '$details', createdAt: '$createdAt' } },
        lastReportedAt: { $max: '$createdAt' },
      },
    },
    { $sort: { count: -1, lastReportedAt: -1 } },
    { $limit: 100 },
  ]).toArray()

  const idsOf = (type) => groups.filter((g) => g._id.targetType === type).map((g) => g._id.targetId)
  const comments = await byId(commentsCollection, idsOf('comment'), { text: 1, userId: 1, spotId: 1, parentId: 1, createdAt: 1 })
  const photos = await byId(imagesCollection, idsOf('photo'), { spotId: 1, createdBy: 1, caption: 1, createdAt: 1 })
  const spotIds = [
    ...idsOf('spot'),
    ...[...comments.values()].map((c) => c.spotId),
    ...[...photos.values()].map((p) => p.spotId),
  ]
  const spots = await byId(spotsCollection, spotIds, { name: 1, emoji: 1, neighbourhood: 1, description: 1, createdBy: 1 })
  const authorIds = [
    ...[...spots.values()].map((s) => s.createdBy).filter(Boolean),
    ...[...comments.values()].map((c) => c.userId),
    ...[...photos.values()].map((p) => p.createdBy).filter(Boolean),
  ]
  const authors = await byId(usersCollection, authorIds, { username: 1, displayName: 1, avatar: 1 })

  const items = []
  for (const group of groups) {
    const { targetType, targetId } = group._id
    const comment = targetType === 'comment' ? comments.get(targetId.toString()) : null
    const photo = targetType === 'photo' ? photos.get(targetId.toString()) : null
    if ((targetType === 'comment' && !comment) || (targetType === 'photo' && !photo)) continue // removed since
    const spot = spots.get((comment?.spotId ?? photo?.spotId ?? targetId).toString())
    if (!spot) continue

    const ownerId = comment ? comment.userId : photo ? photo.createdBy : spot.createdBy
    const reasons = {}
    for (const reason of group.reasons) reasons[reason] = (reasons[reason] ?? 0) + 1

    items.push({
      targetType,
      targetId: targetId.toString(),
      reportCount: group.count,
      reasons,
      notes: group.notes.filter((note) => note.details).slice(0, 5),
      lastReportedAt: group.lastReportedAt,
      spot: {
        id: spot._id.toString(), name: spot.name, emoji: spot.emoji,
        neighbourhood: spot.neighbourhood, description: spot.description,
      },
      comment: comment ? { text: comment.text, createdAt: comment.createdAt, isReply: Boolean(comment.parentId) } : null,
      photo: photo ? { url: `/api/images/${photo._id}`, caption: photo.caption ?? '', createdAt: photo.createdAt } : null,
      author: ownerId ? publicAuthor(authors.get(ownerId.toString())) : null,
    })
  }

  res.json({ items })
}))

// POST /api/reports/resolve — { targetType, targetId, action: 'dismiss' | 'remove' }
// dismiss: the content stays and its open reports close.
// remove: the content goes (a comment takes its replies with it), reports too.
// targetType may be 'spot', 'comment' or 'photo'.
router.post('/resolve', requireAdmin, asyncRoute(async (req, res) => {
  const action = req.body?.action
  if (action !== 'dismiss' && action !== 'remove') {
    return res.status(400).json({ error: 'Choose to dismiss or remove.' })
  }
  const target = await findTarget(req, res)
  if (!target) return
  const { targetType, targetId } = target

  if (action === 'dismiss') {
    await reportsCollection.updateMany(
      { targetType, targetId, status: 'open' },
      { $set: { status: 'dismissed', resolvedAt: new Date(), resolvedBy: req.user._id } },
    )
  } else if (targetType === 'spot') {
    await removeSpots([targetId])
  } else if (targetType === 'photo') {
    await removePhotos([targetId])
  } else {
    await removeComments([targetId])
  }

  res.json({ ok: true })
}))
