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

const existing = await spotsCollection.countDocuments()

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
}

process.exit(0)
