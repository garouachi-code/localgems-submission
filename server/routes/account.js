import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { spotsCollection, usersCollection, ratingsCollection, commentsCollection, reportsCollection, passwordResetsCollection, imagesCollection, likesCollection } from '../db.js'
import { removeSpots, removeComments, removePhotos } from '../removal.js'
import { requireAuth, asyncRoute, toPublicUser, startSession, endSession } from '../auth.js'
import {
  USERNAME_RE, EMAIL_RE, MIN_PASSWORD, LIMITS, AVATAR_MAX_CHARS, AVATAR_RE, messageForDuplicate,
} from '../validation.js'

export const router = Router()

// Everything here is about the signed-in user's own account.
router.use(requireAuth)

// True when the password typed matches the account's saved hash.
async function passwordMatches(user, password) {
  return typeof password === 'string' && password.length > 0 && bcrypt.compare(password, user.passwordHash)
}

// PATCH /api/account/profile — display name, username, bio, location, photo
router.patch('/profile', asyncRoute(async (req, res) => {
  const changes = {}
  const body = req.body ?? {}

  if (body.displayName !== undefined) {
    const displayName = String(body.displayName).trim()
    if (!displayName) return res.status(400).json({ error: 'Display name can’t be empty.' })
    if (displayName.length > LIMITS.displayName) {
      return res.status(400).json({ error: `Display name must be ${LIMITS.displayName} characters or fewer.` })
    }
    changes.displayName = displayName
  }

  if (body.username !== undefined) {
    const username = String(body.username).trim().toLowerCase()
    if (!USERNAME_RE.test(username)) {
      return res.status(400).json({ error: 'Username must be 3–20 characters: letters, numbers or _.' })
    }
    changes.username = username
  }

  for (const field of ['bio', 'location']) {
    if (body[field] !== undefined) {
      const value = String(body[field]).trim()
      if (value.length > LIMITS[field]) {
        return res.status(400).json({ error: `${field === 'bio' ? 'Bio' : 'Location'} must be ${LIMITS[field]} characters or fewer.` })
      }
      changes[field] = value
    }
  }

  if (body.avatar !== undefined) {
    if (body.avatar === null) {
      changes.avatar = null
    } else if (
      typeof body.avatar !== 'string'
      || body.avatar.length > AVATAR_MAX_CHARS
      || !AVATAR_RE.test(body.avatar)
    ) {
      return res.status(400).json({ error: 'That photo couldn’t be used. Try a JPEG or PNG image.' })
    } else {
      changes.avatar = body.avatar
    }
  }

  if (Object.keys(changes).length === 0) {
    return res.json({ user: toPublicUser(req.user) })
  }

  try {
    const updated = await usersCollection.findOneAndUpdate(
      { _id: req.user._id },
      { $set: { ...changes, updatedAt: new Date() } },
      { returnDocument: 'after' },
    )
    res.json({ user: toPublicUser(updated) })
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: messageForDuplicate(error) })
    throw error
  }
}))

// PATCH /api/account/email — needs the current password
router.patch('/email', asyncRoute(async (req, res) => {
  const email = String(req.body.email ?? '').trim().toLowerCase()
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' })
  }
  if (!(await passwordMatches(req.user, req.body.currentPassword))) {
    return res.status(403).json({ error: 'Your current password isn’t right.', field: 'currentPassword' })
  }

  try {
    const updated = await usersCollection.findOneAndUpdate(
      { _id: req.user._id },
      { $set: { email, updatedAt: new Date() } },
      { returnDocument: 'after' },
    )
    res.json({ user: toPublicUser(updated) })
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: messageForDuplicate(error) })
    throw error
  }
}))

// PATCH /api/account/password — needs the current password; signs out other devices
router.patch('/password', asyncRoute(async (req, res) => {
  const newPassword = String(req.body.newPassword ?? '')
  if (!(await passwordMatches(req.user, req.body.currentPassword))) {
    return res.status(403).json({ error: 'Your current password isn’t right.', field: 'currentPassword' })
  }
  if (newPassword.length < MIN_PASSWORD) {
    return res.status(400).json({ error: `New password must be at least ${MIN_PASSWORD} characters.` })
  }

  const updated = await usersCollection.findOneAndUpdate(
    { _id: req.user._id },
    {
      $set: { passwordHash: await bcrypt.hash(newPassword, 12), updatedAt: new Date() },
      $inc: { sessionVersion: 1 }, // every other device's session stops working
    },
    { returnDocument: 'after' },
  )
  startSession(res, updated) // keep this browser signed in with a fresh token
  res.json({ user: toPublicUser(updated) })
}))

// DELETE /api/account — needs the password; removes the account, the gems it shared, its ratings and comments
router.delete('/', asyncRoute(async (req, res) => {
  if (!(await passwordMatches(req.user, req.body?.password))) {
    return res.status(403).json({ error: 'Your password isn’t right.', field: 'password' })
  }

  const shared = await spotsCollection.find({ createdBy: req.user._id }, { projection: { _id: 1 } }).toArray()
  const sharedIds = shared.map((spot) => spot._id)

  await removeSpots(sharedIds)
  await ratingsCollection.deleteMany({ userId: req.user._id })
  // photos they added to other people's gems
  const ownPhotos = await imagesCollection.find({ createdBy: req.user._id }, { projection: { _id: 1 } }).toArray()
  await removePhotos(ownPhotos.map((p) => p._id))
  // their comments, the replies under them, and their likes on other comments
  const ownComments = await commentsCollection.find({ userId: req.user._id }, { projection: { _id: 1 } }).toArray()
  await removeComments(ownComments.map((c) => c._id))
  await commentsCollection.updateMany({ likes: req.user._id }, { $pull: { likes: req.user._id } })
  await reportsCollection.deleteMany({ reporterId: req.user._id })
  await likesCollection.deleteMany({ userId: req.user._id })
  await passwordResetsCollection.deleteMany({ userId: req.user._id })
  await usersCollection.deleteOne({ _id: req.user._id })

  endSession(res)
  res.status(204).end()
}))
