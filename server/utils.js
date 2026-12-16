import { ObjectId } from 'mongodb'
import { usersCollection, spotsCollection } from './db.js'

// Small helpers the routes share, so each rule lives in one place.

// An id from a URL or a request body → an ObjectId, or null when it can't be
// one. Only 24 hex characters count: ObjectId.isValid() alone also accepts any
// 12-character string (e.g. "hello world!"), which would become a nonsense id.
// Routes answer null with a 404: an id that can't exist names nothing.
const OBJECT_ID_RE = /^[a-f0-9]{24}$/i
export function toObjectId(value) {
  return typeof value === 'string' && OBJECT_ID_RE.test(value) ? new ObjectId(value) : null
}

// Never load a photo's bytes when only its details are needed.
export const WITHOUT_BYTES = { projection: { data: 0 } }

// The only fields of a user that are shown next to what they shared or wrote.
const AUTHOR_FIELDS = { username: 1, displayName: 1, avatar: 1 }

// What anyone may see about the person who shared a gem, wrote a comment or
// added a photo: never their email, favourites or anything private.
export function publicAuthor(user) {
  return user
    ? { id: user._id.toString(), username: user.username, displayName: user.displayName, avatar: user.avatar ?? null }
    : null
}

// Many documents by id in one query (no N+1 lookups). Duplicates and missing
// ids are fine. Answers a Map from the id as a string to the document.
export async function findByIds(collection, ids, projection) {
  const unique = [...new Map(ids.filter(Boolean).map((id) => [id.toString(), id])).values()]
  if (unique.length === 0) return new Map()
  const docs = await collection.find({ _id: { $in: unique } }, projection ? { projection } : undefined).toArray()
  return new Map(docs.map((doc) => [doc._id.toString(), doc]))
}

// The authors of a batch of gems, comments or photos, in one query.
export function authorsByIds(ids) {
  return findByIds(usersCollection, ids, AUTHOR_FIELDS)
}

// The gem named in the URL (/api/spots/:id/...), or null after answering 404.
// `projection` limits which fields are loaded when only a few are needed.
export async function findSpotOr404(req, res, projection) {
  const spotId = toObjectId(req.params.id)
  const spot = spotId && await spotsCollection.findOne({ _id: spotId }, projection ? { projection } : undefined)
  if (!spot) {
    res.status(404).json({ error: 'That gem no longer exists.' })
    return null
  }
  return spot
}
