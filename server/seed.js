import { spotsCollection } from './db.js'
import { removeSpots } from './removal.js'

// Puts the original ten gems in the database.
//   npm run seed              add them if the collection is empty; otherwise
//                             repair the seeded gems already there (covers,
//                             missing details, map pins)
//   npm run seed -- --reset   delete the seeded gems (with their ratings,
//                             comments, photos…) and insert them fresh
// Gems people shared themselves (they have a createdBy) are never touched.
//
// Ratings aren't part of the seed: a gem's stars are the average of real users'
// ratings (the `ratings` collection), so every seeded gem starts unrated.

// Cover photos from Unsplash (free to use), one that matches each place,
// requested at 1200x800 so they stay sharp in the large hero and detail views.
const unsplash = (photoId) => `https://images.unsplash.com/photo-${photoId}?auto=format&fit=crop&w=1200&h=800&q=80`

const seedSpots = [
  { name: "Cafe Lumiere", neighbourhood: "Old Medina", vibe: "chill", emoji: "☕", description: "A quiet courtyard cafe with mismatched armchairs and slow mint tea.", imageUrl: unsplash("1509042239860-f550ce710b93"), address: "12 Rue des Andalous, Old Medina", notes: "Ask for the back courtyard table — it's quieter and gets the best afternoon light.", menu: ["Mint tea — 5 TND", "Turkish coffee — 6 TND", "Almond pastries — 4 TND"], hours: "8:00 – 22:00 daily", isFeatured: true },
  { name: "Souk Street Grill", neighbourhood: "Market District", vibe: "foodie", emoji: "🍢", description: "Late-night grilled skewers from a cart that's been there for 20 years.", imageUrl: unsplash("1532636875304-0c89119d9b4d"), address: "Corner of Souk El Attarine", notes: "Opens around 7pm, cash only, usually a short line by 9pm.", menu: ["Beef skewers (3) — 8 TND", "Merguez skewers (3) — 7 TND", "Grilled peppers — 3 TND"], hours: "19:00 – 1:00, closed Mondays", isFeatured: false },
  { name: "The Last Page", neighbourhood: "University Quarter", vibe: "hidden", emoji: "📚", description: "A secondhand bookshop tucked behind a tailor's shop, easy to miss.", imageUrl: unsplash("1481627834876-b7833e8f5570"), address: "4 Passage Ibn Khaldoun (behind the tailor)", notes: "Look for the small blue door, not the tailor's main entrance.", menu: [], hours: "10:00 – 19:00, closed Sundays", isFeatured: false },
  { name: "Terrasse Verte", neighbourhood: "Hillside", vibe: "outdoor", emoji: "🌿", description: "Rooftop terrace with olive trees and a view over the whole city.", imageUrl: unsplash("1559339352-11d035aa65de"), address: "Hillside Residence, Block C, rooftop access", notes: "Best around sunset; bring a light jacket, it gets breezy.", menu: ["House lemonade — 5 TND", "Olive tapenade board — 10 TND"], hours: "16:00 – 23:00 daily", isFeatured: false },
  { name: "Atelier Nour", neighbourhood: "Old Medina", vibe: "cultural", emoji: "🎨", description: "A working ceramics studio where artisans let you watch them throw pots.", imageUrl: unsplash("1493106641515-6b5631de4bb9"), address: "9 Impasse des Potiers, Old Medina", notes: "They'll let you try the wheel if it's not busy — just ask.", menu: [], hours: "9:00 – 17:00, closed Fridays", isFeatured: false },
  { name: "Park Bench Diner", neighbourhood: "Riverside", vibe: "foodie", emoji: "🥙", description: "Street food stall by the river, known for its spicy merguez sandwich.", imageUrl: unsplash("1529006557810-274b9b2fc783"), address: "Riverside Promenade, near the second bridge", notes: "Weekend afternoons get busy — weekday lunch is calmer.", menu: ["Merguez sandwich — 6 TND", "Fries — 3 TND", "Soft drink — 2 TND"], hours: "11:00 – 21:00 daily", isFeatured: false },
  { name: "Hidden Hammam", neighbourhood: "Old Medina", vibe: "hidden", emoji: "🛁", description: "A century-old bathhouse with no sign, found by following the steam.", imageUrl: unsplash("1540555700478-4be289fbecef"), address: "Alley off Rue de la Casbah, unmarked door", notes: "Bring your own towel and flip-flops; separate hours for men and women.", menu: [], hours: "Women 8:00–14:00, Men 15:00–21:00", isFeatured: false },
  { name: "Bluebell Garden", neighbourhood: "Hillside", vibe: "outdoor", emoji: "🌸", description: "A small public garden locals use for morning tai chi and reading.", imageUrl: unsplash("1585320806297-9794b3e4eeae"), address: "Hillside Park, north entrance", notes: "Quietest before 9am; a small kiosk sells water on weekends.", menu: [], hours: "6:00 – 20:00 daily", isFeatured: false },
  { name: "Quiet Corner Jazz Bar", neighbourhood: "University Quarter", vibe: "chill", emoji: "🎷", description: "No sign, no menu online — just follow the saxophone on Friday nights.", imageUrl: unsplash("1415201364774-f6f0bb35f28f"), address: "Basement level, 2 Rue des Etudiants", notes: "Live sets Friday and Saturday after 9pm; arrive early for a table.", menu: ["House wine (glass) — 9 TND", "Cheese board — 12 TND"], hours: "18:00 – 2:00, Thu–Sat", isFeatured: false },
  { name: "Mural Alley", neighbourhood: "Market District", vibe: "cultural", emoji: "🖼️", description: "A back alley covered floor to roof in rotating street art.", imageUrl: unsplash("1547891654-e66ed7ebb968"), address: "Alley between Rue du Marché and Rue Neuve", notes: "Artists repaint sections every few months — worth a repeat visit.", menu: [], hours: "Open 24 hours", isFeatured: false },
]

// Where each seeded gem sits on the map: [longitude, latitude] (GeoJSON order).
// The gems are illustrative, so these are approximate spots in Tunis that fit
// each neighbourhood: the Medina and its souks, the university area by the
// Kasbah, the Belvédère hillside and the Lac promenade for "Riverside".
const seedLocations = {
  'Cafe Lumiere': [10.1695, 36.7992],
  'Souk Street Grill': [10.1714, 36.7987],
  'The Last Page': [10.1648, 36.8023],
  'Terrasse Verte': [10.1785, 36.8207],
  'Atelier Nour': [10.1688, 36.7978],
  'Park Bench Diner': [10.2310, 36.8340],
  'Hidden Hammam': [10.1676, 36.7996],
  'Bluebell Garden': [10.1770, 36.8245],
  'Quiet Corner Jazz Bar': [10.1625, 36.8030],
  'Mural Alley': [10.1735, 36.7975],
}
// Turns a gem's name into its map point, if we have one.
const pointFor = (name) => (seedLocations[name] ? { type: 'Point', coordinates: seedLocations[name] } : undefined)

for (const spot of seedSpots) {
  const location = pointFor(spot.name)
  if (location) spot.location = location
}

// The original gems carry no createdBy: that is how they are told apart from gems people shared.
const SEEDED = { createdBy: { $exists: false } }
const UPLOADED_COVER = /^\/api\/images\//

// Adds the 10 original gems to the database.
async function insertSeed() {
  const now = new Date()
  const result = await spotsCollection.insertMany(seedSpots.map((spot) => ({ ...spot, createdAt: now })))
  console.log(`Inserted ${result.insertedCount} spots`)
}

// Brings seeded gems from an earlier run up to date, matched by name:
// - the cover is replaced when it is empty or an outside link that differs
//   (this is what repairs the broken image links of older seeds), but a photo
//   someone uploaded and chose as the cover is kept;
// - details and map pins are only filled in when missing, so a moderator's
//   edits to the text stay.
async function repairSeed() {
  let covers = 0
  let details = 0
  for (const spot of seedSpots) {
    const cover = await spotsCollection.updateOne(
      { name: spot.name, ...SEEDED, imageUrl: { $not: UPLOADED_COVER, $ne: spot.imageUrl } },
      { $set: { imageUrl: spot.imageUrl } },
    )
    covers += cover.modifiedCount
    for (const field of ['address', 'notes', 'menu', 'hours', 'location']) {
      if (spot[field] === undefined) continue
      const filled = await spotsCollection.updateOne(
        { name: spot.name, ...SEEDED, [field]: { $exists: false } },
        { $set: { [field]: spot[field] } },
      )
      details += filled.modifiedCount
    }
  }
  console.log(`Repaired ${covers} covers and filled in ${details} missing details on the seeded gems`)
}

if (process.argv.includes('--reset')) {
  const seeded = await spotsCollection.find(SEEDED, { projection: { _id: 1 } }).toArray()
  await removeSpots(seeded.map((spot) => spot._id)) // same cascade as deleting a gem in the app
  console.log(`Removed ${seeded.length} seeded spots`)
  await insertSeed()
} else if (await spotsCollection.countDocuments() === 0) {
  await insertSeed()
} else {
  await repairSeed()
}

process.exit(0)
