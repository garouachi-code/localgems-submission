import { MongoClient } from 'mongodb'
import dns from 'dns'
import 'dotenv/config'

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
export const spotsCollection = db.collection('spots')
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
