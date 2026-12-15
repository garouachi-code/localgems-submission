import { spotsCollection } from './db.js'

// Ratings aren't part of the seed: a gem's stars are the average of real users'
// ratings (the `ratings` collection), so every seeded gem starts unrated.

const seedSpots = [
  { name: "Cafe Lumiere", neighbourhood: "Old Medina", vibe: "chill", emoji: "☕", description: "A quiet courtyard cafe with mismatched armchairs and slow mint tea.", imageUrl: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSVtx4-hJAcsyFHv65cDBJyZxuZXHiGfRm-KxlhScErQQt0fQVUpSOBIZ9X&s=10", address: "12 Rue des Andalous, Old Medina", notes: "Ask for the back courtyard table — it's quieter and gets the best afternoon light.", menu: ["Mint tea — 5 TND", "Turkish coffee — 6 TND", "Almond pastries — 4 TND"], hours: "8:00 – 22:00 daily", isFeatured: true },
  { name: "Souk Street Grill", neighbourhood: "Market District", vibe: "foodie", emoji: "🍢", description: "Late-night grilled skewers from a cart that's been there for 20 years.", imageUrl: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQslsT4h6SVWXQBNwnKBz7-aDDxMAEvpbXcLnRZJRcJ0MZcvjJZn9vAdaXThttps://picsum.photos/seed/souk-grill/600/400s=10", address: "Corner of Souk El Attarine", notes: "Opens around 7pm, cash only, usually a short line by 9pm.", menu: ["Beef skewers (3) — 8 TND", "Merguez skewers (3) — 7 TND", "Grilled peppers — 3 TND"], hours: "19:00 – 1:00, closed Mondays", isFeatured: false },
  { name: "The Last Page", neighbourhood: "University Quarter", vibe: "hidden", emoji: "📚", description: "A secondhand bookshop tucked behind a tailor's shop, easy to miss.", imageUrl: "https://picsum.photos/seed/last-page/600/400", address: "4 Passage Ibn Khaldoun (behind the tailor)", notes: "Look for the small blue door, not the tailor's main entrance.", menu: [], hours: "10:00 – 19:00, closed Sundays", isFeatured: false },
  { name: "Terrasse Verte", neighbourhood: "Hillside", vibe: "outdoor", emoji: "🌿", description: "Rooftop terrace with olive trees and a view over the whole city.", imageUrl: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRcdOv-Fy74bdEVJ42qx00xYuZ8_ZYM4hhEqS8r1Rq9Hwhttps://picsum.photos/seed/terrasse-verte/600/400s=10", address: "Hillside Residence, Block C, rooftop access", notes: "Best around sunset; bring a light jacket, it gets breezy.", menu: ["House lemonade — 5 TND", "Olive tapenade board — 10 TND"], hours: "16:00 – 23:00 daily", isFeatured: false },
  { name: "Atelier Nour", neighbourhood: "Old Medina", vibe: "cultural", emoji: "🎨", description: "A working ceramics studio where artisans let you watch them throw pots.", imageUrl: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQszC8PnNQzMBtoupjZw8F6stxgs2YlGo18PxAH-0dnYghttps://picsum.photos/seed/atelier-nour/600/400s=10", address: "9 Impasse des Potiers, Old Medina", notes: "They'll let you try the wheel if it's not busy — just ask.", menu: [], hours: "9:00 – 17:00, closed Fridays", isFeatured: false },
  { name: "Park Bench Diner", neighbourhood: "Riverside", vibe: "foodie", emoji: "🥙", description: "Street food stall by the river, known for its spicy merguez sandwich.", imageUrl: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQIaW48OobfKFsPJXlr-UfievEWeWRcp-O8QuLMKVj_9Qhttps://picsum.photos/seed/park-bench/600/400s=10", address: "Riverside Promenade, near the second bridge", notes: "Weekend afternoons get busy — weekday lunch is calmer.", menu: ["Merguez sandwich — 6 TND", "Fries — 3 TND", "Soft drink — 2 TND"], hours: "11:00 – 21:00 daily", isFeatured: false },
  { name: "Hidden Hammam", neighbourhood: "Old Medina", vibe: "hidden", emoji: "🛁", description: "A century-old bathhouse with no sign, found by following the steam.", imageUrl: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRT9FLbbtbdvr4jBCyrqKR0K5rppGh3q58POiaMXv3xbghttps://picsum.photos/seed/hidden-hammam/600/400s=10", address: "Alley off Rue de la Casbah, unmarked door", notes: "Bring your own towel and flip-flops; separate hours for men and women.", menu: [], hours: "Women 8:00–14:00, Men 15:00–21:00", isFeatured: false },
  { name: "Bluebell Garden", neighbourhood: "Hillside", vibe: "outdoor", emoji: "🌸", description: "A small public garden locals use for morning tai chi and reading.", imageUrl: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTkHg9oLNBra5JoeGh9FwjozrPTSwUwVC-3MwUOIJJiEwhttps://picsum.photos/seed/bluebell-garden/600/400s=10", address: "Hillside Park, north entrance", notes: "Quietest before 9am; a small kiosk sells water on weekends.", menu: [], hours: "6:00 – 20:00 daily", isFeatured: false },
  { name: "Quiet Corner Jazz Bar", neighbourhood: "University Quarter", vibe: "chill", emoji: "🎷", description: "No sign, no menu online — just follow the saxophone on Friday nights.", imageUrl: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSZQvk6sYmT17dHyEHcz1sgVeqQTeoadVv1SDRMUQG33ghttps://picsum.photos/seed/jazz-bar/600/400s=10", address: "Basement level, 2 Rue des Etudiants", notes: "Live sets Friday and Saturday after 9pm; arrive early for a table.", menu: ["House wine (glass) — 9 TND", "Cheese board — 12 TND"], hours: "18:00 – 2:00, Thu–Sat", isFeatured: false },
  { name: "Mural Alley", neighbourhood: "Market District", vibe: "cultural", emoji: "🖼️", description: "A back alley covered floor to roof in rotating street art.", imageUrl: "https://picsum.photos/seed/mural-alley/600/400", address: "Alley between Rue du Marché and Rue Neuve", notes: "Artists repaint sections every few months — worth a repeat visit.", menu: [], hours: "Open 24 hours", isFeatured: false },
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
const pointFor = (name) => (seedLocations[name] ? { type: 'Point', coordinates: seedLocations[name] } : undefined)

for (const spot of seedSpots) {
  const location = pointFor(spot.name)
  if (location) spot.location = location
}

const existing = await spotsCollection.countDocuments()

// Seeded gems from before the map existed get their pin; gems people shared are left alone.
async function backfillLocations() {
  let placed = 0
  for (const name of Object.keys(seedLocations)) {
    const result = await spotsCollection.updateOne(
      { name, createdBy: { $exists: false }, location: { $exists: false } },
      { $set: { location: pointFor(name) } },
    )
    placed += result.modifiedCount
  }
  return placed
}

if (existing === 0) {
  const result = await spotsCollection.insertMany(seedSpots)
  console.log(`Inserted ${result.insertedCount} spots`)
} else {
  // Already seeded in an earlier run — backfill any field that's missing
  // on existing documents, matched by name, without touching user-added spots.
  let updated = 0
  for (const spot of seedSpots) {
    const result = await spotsCollection.updateOne(
      { name: spot.name, $or: [{ imageUrl: { $exists: false } }, { imageUrl: '' }, { address: { $exists: false } }] },
      { $set: { imageUrl: spot.imageUrl, address: spot.address, notes: spot.notes, menu: spot.menu, hours: spot.hours } }
    )
    updated += result.modifiedCount
  }
  console.log(`spots collection already has ${existing} documents — backfilled ${updated} of them`)
  console.log(`placed ${await backfillLocations()} seeded gems on the map`)
}

process.exit(0)
