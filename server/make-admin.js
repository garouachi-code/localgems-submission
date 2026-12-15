import { usersCollection } from './db.js'

// Lets an account review reports at #/moderation.
//   npm run make-admin <username>               grant
//   npm run make-admin <username> -- --remove   take it away
const [username, flag] = process.argv.slice(2)
if (!username) {
  console.error('Usage: npm run make-admin <username> [-- --remove]')
  process.exit(1)
}

const remove = flag === '--remove'
const result = await usersCollection.updateOne(
  { username: username.trim().toLowerCase() },
  remove ? { $unset: { role: '' } } : { $set: { role: 'admin' } },
)

if (result.matchedCount === 0) {
  console.error(`No account with the username "${username}".`)
  process.exit(1)
}
console.log(remove ? `@${username} is no longer a moderator.` : `@${username} is now a moderator.`)
process.exit(0)
