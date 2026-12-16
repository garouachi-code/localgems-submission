import { Router } from 'express'
import { spotsCollection, commentsCollection } from '../db.js'
import { requireAuth, asyncRoute, isAdmin } from '../auth.js'
import { removeComments } from '../removal.js'
import { COMMENT_MAX } from '../validation.js'
import { toObjectId, publicAuthor, authorsByIds, findSpotOr404 } from '../utils.js'

export const router = Router()

// Who may delete a comment: whoever wrote it, the person who shared the gem
// it is on, or a moderator.
function canDeleteComment(comment, spot, user) {
  if (!user) return false
  return comment.userId.equals(user._id) || Boolean(spot?.createdBy?.equals(user._id)) || isAdmin(user)
}

// Shape a comment for the browser, from the viewer's point of view.
function toClientComment(doc, viewer, authors, spot) {
  const author = authors.get(doc.userId.toString())
  const likes = doc.likes ?? []
  const viewerId = viewer?._id
  return {
    id: doc._id.toString(),
    parentId: doc.parentId ? doc.parentId.toString() : null,
    text: doc.text,
    createdAt: doc.createdAt,
    author: publicAuthor(author),
    likeCount: likes.length,
    likedByMe: Boolean(viewerId && likes.some((id) => id.equals(viewerId))),
    isOwn: Boolean(viewerId && doc.userId.equals(viewerId)),
    // only the person who wrote a comment can change its words
    canEdit: Boolean(viewerId && doc.userId.equals(viewerId)),
    editedAt: doc.editedAt ?? null,
    canDelete: canDeleteComment(doc, spot, viewer),
  }
}

// GET /api/spots/:id/comments — everyone can read. Newest conversations first;
// replies under each, oldest first, like a social feed.
router.get('/spots/:id/comments', asyncRoute(async (req, res) => {
  const spot = await findSpotOr404(req, res, { createdBy: 1 })
  if (!spot) return
  const spotId = spot._id

  const docs = await commentsCollection.find({ spotId }).sort({ createdAt: 1 }).toArray()
  const authors = await authorsByIds(docs.map((d) => d.userId))
  const shaped = docs.map((doc) => toClientComment(doc, req.user, authors, spot))

  const repliesByParent = new Map()
  for (const comment of shaped) {
    if (!comment.parentId) continue
    if (!repliesByParent.has(comment.parentId)) repliesByParent.set(comment.parentId, [])
    repliesByParent.get(comment.parentId).push(comment)
  }
  const threads = shaped
    .filter((comment) => !comment.parentId)
    .reverse()
    .map((comment) => ({ ...comment, replies: repliesByParent.get(comment.id) ?? [] }))

  res.json({ comments: threads, total: shaped.length })
}))

// POST /api/spots/:id/comments — { text, parentId? } (signed-in users)
router.post('/spots/:id/comments', requireAuth, asyncRoute(async (req, res) => {
  const spot = await findSpotOr404(req, res, { createdBy: 1 })
  if (!spot) return
  const spotId = spot._id

  const text = String(req.body?.text ?? '').trim()
  if (!text) return res.status(400).json({ error: 'Write something first.' })
  if (text.length > COMMENT_MAX) {
    return res.status(400).json({ error: `Comments can be up to ${COMMENT_MAX} characters.` })
  }

  let parentId = null
  if (req.body?.parentId) {
    parentId = toObjectId(req.body.parentId)
    const parent = parentId && await commentsCollection.findOne({ _id: parentId, spotId })
    if (!parent) return res.status(404).json({ error: 'That comment no longer exists.' })
    // replies stay one level deep: replying to a reply joins its thread
    if (parent.parentId) parentId = parent.parentId
  }

  const doc = { spotId, userId: req.user._id, text, parentId, likes: [], createdAt: new Date() }
  const result = await commentsCollection.insertOne(doc)
  doc._id = result.insertedId

  const authors = new Map([[req.user._id.toString(), req.user]])
  res.status(201).json({ ...toClientComment(doc, req.user, authors, spot), replies: [] })
}))

// PATCH /api/comments/:id — { text } (only the comment's author).
// Likes and replies stay; the comment is marked as edited.
router.patch('/comments/:id', requireAuth, asyncRoute(async (req, res) => {
  const commentId = toObjectId(req.params.id)
  const comment = commentId && await commentsCollection.findOne({ _id: commentId })
  if (!comment) return res.status(404).json({ error: 'That comment no longer exists.' })
  if (!comment.userId.equals(req.user._id)) {
    return res.status(403).json({ error: 'You can only edit your own comments.' })
  }

  const text = String(req.body?.text ?? '').trim()
  if (!text) return res.status(400).json({ error: 'Write something first, or delete the comment instead.' })
  if (text.length > COMMENT_MAX) {
    return res.status(400).json({ error: `Comments can be up to ${COMMENT_MAX} characters.` })
  }

  const updated = text === comment.text
    ? comment // nothing changed: don't mark it edited
    : await commentsCollection.findOneAndUpdate(
      { _id: commentId },
      { $set: { text, editedAt: new Date() } },
      { returnDocument: 'after' },
    )

  const spot = await spotsCollection.findOne({ _id: comment.spotId }, { projection: { createdBy: 1 } })
  const authors = new Map([[req.user._id.toString(), req.user]])
  res.json(toClientComment(updated, req.user, authors, spot))
}))

// POST /api/comments/:id/like — like or unlike (signed-in users)
router.post('/comments/:id/like', requireAuth, asyncRoute(async (req, res) => {
  const commentId = toObjectId(req.params.id)
  const comment = commentId && await commentsCollection.findOne({ _id: commentId })
  if (!comment) return res.status(404).json({ error: 'That comment no longer exists.' })

  const liked = (comment.likes ?? []).some((id) => id.equals(req.user._id))
  const updated = await commentsCollection.findOneAndUpdate(
    { _id: commentId },
    liked ? { $pull: { likes: req.user._id } } : { $addToSet: { likes: req.user._id } },
    { returnDocument: 'after' },
  )
  res.json({ likeCount: updated.likes.length, likedByMe: !liked })
}))

// DELETE /api/comments/:id — the comment's author, the gem's sharer, or a
// moderator. Deleting a comment also deletes its replies and any reports about
// them: the same cascade the moderation queue uses (removal.js).
router.delete('/comments/:id', requireAuth, asyncRoute(async (req, res) => {
  const commentId = toObjectId(req.params.id)
  const comment = commentId && await commentsCollection.findOne({ _id: commentId })
  if (!comment) return res.status(404).json({ error: 'That comment no longer exists.' })

  const spot = await spotsCollection.findOne({ _id: comment.spotId }, { projection: { createdBy: 1 } })
  if (!canDeleteComment(comment, spot, req.user)) {
    return res.status(403).json({ error: 'You can only delete your own comments.' })
  }

  res.json({ deleted: await removeComments([commentId]) })
}))
