import {
  spotsCollection, usersCollection, ratingsCollection, commentsCollection,
  imagesCollection, reportsCollection, likesCollection,
} from './db.js'
import { ObjectId } from 'mongodb'

// "/api/images/<id>" → that ObjectId; anything else (an outside URL, '') → null.
export function imageIdFromUrl(url) {
  const match = /^\/api\/images\/([a-f0-9]{24})$/.exec(url ?? '')
  return match ? new ObjectId(match[1]) : null
}

// Everything that goes when content is removed, in one place, whoever removes
// it: the person who shared it, a moderator, or an account being deleted.

// Gems, with their ratings, comments, photos, places in favourites, and any
// reports about them or their comments.
export async function removeSpots(spotIds) {
  if (spotIds.length === 0) return
  const comments = await commentsCollection.find({ spotId: { $in: spotIds } }, { projection: { _id: 1 } }).toArray()
  const photos = await imagesCollection.find({ spotId: { $in: spotIds } }, { projection: { _id: 1 } }).toArray()

  await spotsCollection.deleteMany({ _id: { $in: spotIds } })
  await ratingsCollection.deleteMany({ spotId: { $in: spotIds } })
  await commentsCollection.deleteMany({ spotId: { $in: spotIds } })
  await imagesCollection.deleteMany({ spotId: { $in: spotIds } })
  await usersCollection.updateMany(
    { favourites: { $in: spotIds } },
    { $pull: { favourites: { $in: spotIds } } },
  )
  await reportsCollection.deleteMany({
    $or: [
      { targetType: 'spot', targetId: { $in: spotIds } },
      { targetType: 'comment', targetId: { $in: comments.map((c) => c._id) } },
      { targetType: 'photo', targetId: { $in: photos.map((p) => p._id) } },
    ],
  })
  await likesCollection.deleteMany({
    $or: [
      { targetType: 'spot', targetId: { $in: spotIds } },
      { targetType: 'photo', targetId: { $in: photos.map((p) => p._id) } },
    ],
  })
}

// Photos from a gem's gallery, and reports about them. A gem whose cover was
// one of them falls back to its emoji.
export async function removePhotos(photoIds) {
  if (photoIds.length === 0) return 0
  const result = await imagesCollection.deleteMany({ _id: { $in: photoIds } })
  await spotsCollection.updateMany(
    { imageUrl: { $in: photoIds.map((id) => `/api/images/${id}`) } },
    { $set: { imageUrl: '' } },
  )
  await reportsCollection.deleteMany({ targetType: 'photo', targetId: { $in: photoIds } })
  await likesCollection.deleteMany({ targetType: 'photo', targetId: { $in: photoIds } })
  return result.deletedCount
}

// Comments, the replies under them, and reports about any of those.
// Returns how many comments went (replies included).
export async function removeComments(commentIds) {
  if (commentIds.length === 0) return 0
  const replies = await commentsCollection.find({ parentId: { $in: commentIds } }, { projection: { _id: 1 } }).toArray()
  const allIds = [...commentIds, ...replies.map((r) => r._id)]

  const result = await commentsCollection.deleteMany({ _id: { $in: allIds } })
  await reportsCollection.deleteMany({ targetType: 'comment', targetId: { $in: allIds } })
  return result.deletedCount
}
