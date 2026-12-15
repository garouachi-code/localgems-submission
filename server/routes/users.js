import { Router } from 'express'
import { usersCollection, spotsCollection, ratingsCollection, commentsCollection } from '../db.js'
import { asyncRoute, isAdmin } from '../auth.js'
import { USERNAME_RE } from '../validation.js'

export const router = Router()

const RECENT_COMMENTS = 8

// GET /api/users/:username — someone's public profile, open to everyone.
// Only what they already show the world: never their email or favourites,
// and only how many ratings they gave, not which gems or how many stars
// (ratings have always been anonymous averages).
// Their shared gems aren't listed here: the browser already has every gem.
router.get('/:username', asyncRoute(async (req, res) => {
  const username = String(req.params.username ?? '').toLowerCase()
  const user = USERNAME_RE.test(username) && await usersCollection.findOne(
    { username },
    { projection: { username: 1, displayName: 1, avatar: 1, bio: 1, location: 1, createdAt: 1, role: 1 } },
  )
  if (!user) return res.status(404).json({ error: 'No one goes by that name here.' })

  const [gems, ratings, comments, recent] = await Promise.all([
    spotsCollection.countDocuments({ createdBy: user._id }),
    ratingsCollection.countDocuments({ userId: user._id }),
    commentsCollection.countDocuments({ userId: user._id }),
    commentsCollection
      .find({ userId: user._id }, { projection: { text: 1, spotId: 1, parentId: 1, createdAt: 1, editedAt: 1 } })
      .sort({ createdAt: -1 })
      .limit(RECENT_COMMENTS)
      .toArray(),
  ])

  const spots = await spotsCollection
    .find({ _id: { $in: recent.map((c) => c.spotId) } }, { projection: { name: 1, emoji: 1 } })
    .toArray()
  const spotsById = new Map(spots.map((s) => [s._id.toString(), s]))

  res.json({
    profile: {
      id: user._id.toString(),
      username: user.username,
      displayName: user.displayName ?? '',
      avatar: user.avatar ?? null,
      bio: user.bio ?? '',
      location: user.location ?? '',
      createdAt: user.createdAt ?? user._id.getTimestamp(),
      isModerator: isAdmin(user),
    },
    stats: { gems, ratings, comments },
    recentComments: recent
      .filter((c) => spotsById.has(c.spotId.toString()))
      .map((c) => {
        const spot = spotsById.get(c.spotId.toString())
        return {
          id: c._id.toString(),
          text: c.text,
          createdAt: c.createdAt,
          editedAt: c.editedAt ?? null,
          isReply: Boolean(c.parentId),
          spot: { id: spot._id.toString(), name: spot.name, emoji: spot.emoji },
        }
      }),
  })
}))
