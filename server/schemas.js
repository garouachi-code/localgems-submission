import {
  VIBES, SPOT_FIELD_MAX, MENU_MAX, LIMITS, USERNAME_RE, COMMENT_MAX, CAPTION_MAX,
  REPORT_REASONS, REPORT_DETAILS_MAX, AVATAR_MAX_CHARS,
} from './validation.js'

// The shape of every collection, enforced by MongoDB itself with $jsonSchema
// validators. We use the native driver (no Mongoose), so this file is where the
// schema lives. The routes still check every request first and answer with a
// friendly 400; these validators are the safety net underneath: a bug, a
// script or a manual edit can't store a gem with a made-up vibe or a rating of
// 7 stars. The limits come from validation.js, the same numbers the routes use.
//
// How the collections relate (see docs/entity-diagram.md):
//   spots.createdBy     → users._id   (missing on the original seeded gems)
//   users.favourites[]  → spots._id
//   ratings             → spots._id + users._id (one per person per gem)
//   comments            → spots._id + users._id, parentId → comments._id
//   images              → spots._id + users._id (createdBy)
//   likes               → spots._id or images._id (targetType) + users._id
//   reports             → spots._id, comments._id or images._id + users._id
//   passwordResets      → users._id

// Small builders, so each schema below reads like a list of fields.
// (A description is only added when given: the driver would send a missing
// one as null, which MongoDB refuses.)
const described = (rule, description) => (description ? { ...rule, description } : rule)
const id = (description) => described({ bsonType: 'objectId' }, description)
const date = (description) => described({ bsonType: 'date' }, description)
const text = (maxLength, description) => described({ bsonType: 'string', maxLength }, description)
const oneOf = (values, description) => described({ bsonType: 'string', enum: values }, description)

// Every reason any report may give (the routes check the reason per type).
const ALL_REPORT_REASONS = [...new Set(Object.values(REPORT_REASONS).flat())]

// A GeoJSON point, [longitude, latitude], as stored for the 2dsphere index.
const geoPoint = {
  bsonType: 'object',
  required: ['type', 'coordinates'],
  properties: {
    type: { enum: ['Point'] },
    coordinates: {
      bsonType: 'array',
      minItems: 2,
      maxItems: 2,
      items: { bsonType: 'number' },
    },
  },
  description: 'where the gem is on the map',
}

export const schemas = {
  // A gem. The original seeded gems have no createdBy/createdAt.
  // `isFavourite` and `rating` may linger on very old seeded documents; extra
  // fields are allowed so those still validate (the API never sends them).
  spots: {
    bsonType: 'object',
    required: ['name', 'neighbourhood', 'vibe', 'description', 'imageUrl'],
    properties: {
      name: { ...text(SPOT_FIELD_MAX.name, 'the gem’s name'), minLength: 1 },
      neighbourhood: { ...text(SPOT_FIELD_MAX.neighbourhood), minLength: 1 },
      vibe: oneOf(VIBES, 'one of the fixed vibes the filters use'),
      emoji: text(SPOT_FIELD_MAX.emoji),
      description: { ...text(SPOT_FIELD_MAX.description), minLength: 1 },
      address: text(SPOT_FIELD_MAX.address),
      notes: text(SPOT_FIELD_MAX.notes),
      hours: text(SPOT_FIELD_MAX.hours),
      menu: {
        bsonType: 'array',
        maxItems: MENU_MAX.items,
        items: text(MENU_MAX.item),
      },
      imageUrl: { bsonType: 'string', description: '"" (emoji only), /api/images/<id>, or an outside link' },
      location: geoPoint,
      isFeatured: { bsonType: 'bool' },
      createdBy: id('the user who shared it'),
      createdAt: date(),
      editedAt: date('last change by its owner or a moderator'),
    },
  },

  users: {
    bsonType: 'object',
    required: ['username', 'email', 'passwordHash', 'createdAt'],
    properties: {
      username: { bsonType: 'string', pattern: USERNAME_RE.source, description: 'lowercase, unique' },
      email: { bsonType: 'string', description: 'lowercase, unique' },
      displayName: text(LIMITS.displayName),
      passwordHash: { bsonType: 'string', description: 'bcrypt hash, never the password' },
      bio: text(LIMITS.bio),
      location: text(LIMITS.location, 'free text shown on the profile (not a map point)'),
      avatar: { bsonType: ['string', 'null'], maxLength: AVATAR_MAX_CHARS, description: 'a small data URL, or null' },
      favourites: { bsonType: 'array', items: { bsonType: 'objectId' }, description: 'ids of saved gems' },
      sessionVersion: { bsonType: 'number', minimum: 0, description: 'bumped to revoke every older session token' },
      role: oneOf(['admin'], 'only moderators have a role'),
      createdAt: date(),
      updatedAt: date(),
    },
  },

  // One rating per person per gem (a unique index enforces the "one").
  ratings: {
    bsonType: 'object',
    required: ['spotId', 'userId', 'stars', 'createdAt'],
    properties: {
      spotId: id('the gem rated'),
      userId: id('who rated it'),
      stars: { bsonType: 'number', minimum: 1, maximum: 5, multipleOf: 1, description: 'whole stars, 1 to 5' },
      createdAt: date(),
      updatedAt: date(),
    },
  },

  // Comments and replies. A reply's parentId points at a top-level comment.
  comments: {
    bsonType: 'object',
    required: ['spotId', 'userId', 'text', 'parentId', 'likes', 'createdAt'],
    properties: {
      spotId: id('the gem it is on'),
      userId: id('who wrote it'),
      text: { ...text(COMMENT_MAX), minLength: 1 },
      parentId: { bsonType: ['objectId', 'null'], description: 'the comment it replies to, or null' },
      likes: { bsonType: 'array', items: { bsonType: 'objectId' }, description: 'ids of users who liked it' },
      createdAt: date(),
      editedAt: date(),
    },
  },

  // Uploaded photos, kept out of `spots` so listing gems stays light.
  images: {
    bsonType: 'object',
    required: ['spotId', 'data', 'contentType', 'size', 'createdAt'],
    properties: {
      spotId: id('the gem it belongs to'),
      data: { bsonType: 'binData', description: 'the image bytes' },
      contentType: oneOf(['image/jpeg', 'image/png', 'image/webp']),
      size: { bsonType: ['int', 'long'], minimum: 1, description: 'bytes' },
      caption: text(CAPTION_MAX),
      createdBy: id('who uploaded it'),
      createdAt: date(),
    },
  },

  // Likes on feed posts: a gem or a photo (targetType says which collection).
  likes: {
    bsonType: 'object',
    required: ['targetType', 'targetId', 'userId', 'createdAt'],
    properties: {
      targetType: oneOf(['spot', 'photo']),
      targetId: id('a spots._id or images._id'),
      userId: id('who liked it'),
      createdAt: date(),
    },
  },

  // Password-reset links. Only a SHA-256 of the token is stored.
  passwordResets: {
    bsonType: 'object',
    required: ['userId', 'tokenHash', 'expiresAt', 'createdAt'],
    properties: {
      userId: id('whose password'),
      tokenHash: { bsonType: 'string', pattern: '^[a-f0-9]{64}$', description: 'hex SHA-256 of the emailed token' },
      expiresAt: date('a TTL index deletes the document at this time'),
      createdAt: date(),
    },
  },

  // Reports about a gem, a comment or a photo.
  reports: {
    bsonType: 'object',
    required: ['targetType', 'targetId', 'reporterId', 'reason', 'status', 'createdAt'],
    properties: {
      targetType: oneOf(['spot', 'comment', 'photo']),
      targetId: id('a spots, comments or images _id'),
      reporterId: id('who reported it (never shown, not even to moderators)'),
      reason: oneOf(ALL_REPORT_REASONS),
      details: text(REPORT_DETAILS_MAX),
      status: oneOf(['open', 'dismissed']),
      createdAt: date(),
      resolvedAt: date(),
      resolvedBy: id('the moderator who dismissed it'),
    },
  },
}

// Attach each validator to its collection (creating the collection if it
// doesn't exist yet). Runs at every start-up, so changing a schema here is all
// it takes. "moderate" checks every insert and every update of a valid
// document; an old document that was already invalid can still be updated, so
// a stricter rule never locks existing data. "error" rejects bad writes.
export async function applySchemas(db) {
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name))
  for (const [name, $jsonSchema] of Object.entries(schemas)) {
    const options = { validator: { $jsonSchema }, validationLevel: 'moderate', validationAction: 'error' }
    try {
      if (existing.has(name)) await db.command({ collMod: name, ...options })
      else await db.createCollection(name, options)
    } catch (error) {
      // e.g. a hosted database user without the collMod privilege: the API
      // still validates every request, so carry on rather than refuse to start.
      console.warn(`Could not apply the ${name} schema validator: ${error.message}`)
    }
  }
}
