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
