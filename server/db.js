import { MongoClient } from 'mongodb'
import dns from 'dns'
import 'dotenv/config'
import { applySchemas } from './schemas.js'

// This machine's configured DNS resolver refuses the SRV/TXT lookups that
// mongodb+srv:// connection strings require, even though public resolvers
// answer fine — point Node at a public resolver just for these lookups.
dns.setServers(['8.8.8.8', '1.1.1.1'])

const uri = process.env.MONGODB_URI
if (!uri) {
  throw new Error('Missing MONGODB_URI in server/.env — see .env.example')
}

const client = new MongoClient(uri)
await client.connect()

export const db = client.db('localgems')

// Every collection's shape is checked by MongoDB itself ($jsonSchema
// validators, see schemas.js). Applied before the indexes below, which would
// otherwise create the collections without a validator.
await applySchemas(db)

// Indexes: each one below serves a query the API runs, or enforces a rule
// (unique = "only one of these"). docs/entity-diagram.md lists them all.
export const spotsCollection = db.collection('spots')
// `location` is an optional GeoJSON point; gems without one are simply left out.
await spotsCollection.createIndex({ location: '2dsphere' })
export const usersCollection = db.collection('users')

// One account per email and per username. Both are stored lowercased,
// so "Sara@Mail.com" and "sara@mail.com" count as the same address.
await usersCollection.createIndex({ email: 1 }, { unique: true })
await usersCollection.createIndex({ username: 1 }, { unique: true })

// One rating per person per gem: { spotId, userId, stars (1–5), createdAt, updatedAt }.
// A gem's score is the live average of these, never a number typed into the gem.
export const ratingsCollection = db.collection('ratings')
await ratingsCollection.createIndex({ spotId: 1, userId: 1 }, { unique: true })
await ratingsCollection.createIndex({ userId: 1 })

// Comments on gems: { spotId, userId, text, parentId (null, or the comment it
// replies to), likes: [userId], createdAt }. Replies go one level deep.
export const commentsCollection = db.collection('comments')
await commentsCollection.createIndex({ spotId: 1, createdAt: -1 })
await commentsCollection.createIndex({ parentId: 1 })
await commentsCollection.createIndex({ userId: 1 })

// Photos people upload for their gems: { spotId, data (Binary), contentType,
// size, createdBy, createdAt }. Kept apart from spots so listing every spot
// stays light; a spot points at its photo with imageUrl "/api/images/<id>".
export const imagesCollection = db.collection('images')
await imagesCollection.createIndex({ spotId: 1, createdAt: 1 })
await imagesCollection.createIndex({ createdBy: 1 })

// Likes on feed posts: { targetType ('spot' | 'photo'), targetId, userId, createdAt }.
// One like per person per post.
export const likesCollection = db.collection('likes')
await likesCollection.createIndex({ targetType: 1, targetId: 1, userId: 1 }, { unique: true })
await likesCollection.createIndex({ userId: 1 })

// Password-reset links: { userId, tokenHash, expiresAt, createdAt }. Only a
// SHA-256 of the token is kept, so a copy of the database can't be used to
// reset anyone's password. MongoDB deletes each one once it expires.
export const passwordResetsCollection = db.collection('passwordResets')
await passwordResetsCollection.createIndex({ tokenHash: 1 }, { unique: true })
await passwordResetsCollection.createIndex({ userId: 1 })
await passwordResetsCollection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })

// Reports people file about a gem or a comment: { targetType ('spot' | 'comment'),
// targetId, reporterId, reason, details, status ('open' | 'dismissed'), createdAt }.
// One report per person per item. A report goes away with the item it is about;
// a dismissed one stays, so the same person can't file it again.
export const reportsCollection = db.collection('reports')
await reportsCollection.createIndex({ targetType: 1, targetId: 1, reporterId: 1 }, { unique: true })
await reportsCollection.createIndex({ status: 1, createdAt: -1 })
await reportsCollection.createIndex({ reporterId: 1 })
