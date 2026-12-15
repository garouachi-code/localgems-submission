// Searching and sorting the collection, all in the browser (every gem is
// already loaded). Matching ignores case and accents, so "cafe" finds
// "Café Lumière", and every word typed must appear somewhere in the gem.

export const SORTS = [
  { value: 'top', label: 'Top rated' },
  { value: 'newest', label: 'Newest' },
  { value: 'discussed', label: 'Most discussed' },
  { value: 'name', label: 'A – Z' },
  { value: 'near', label: 'Nearest to me' },
]

export const DEFAULT_SORT = 'top'

// Sorts that need the visitor's position (asked for when chosen, not remembered).
export const NEEDS_POSITION = new Set(['near'])

function normalize(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // strip accents
    .toLowerCase()
}

// Everything a visitor might search a gem by, as one lowercase string.
function searchableText(spot) {
  return normalize([
    spot.name,
    spot.neighbourhood,
    spot.description,
    spot.vibe,
    spot.address,
    spot.notes,
    ...(spot.menu ?? []),
    spot.author?.username,
    spot.author?.displayName,
  ].join(' '))
}

export function searchSpots(spots, query) {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return spots
  return spots.filter((spot) => {
    const text = searchableText(spot)
    return words.every((word) => text.includes(word))
  })
}

// When a gem was added: MongoDB ids start with their creation time in seconds,
// so this works even for older gems saved without a createdAt.
function addedAt(spot) {
  if (spot.createdAt) return new Date(spot.createdAt).getTime()
  const seconds = parseInt(String(spot.id).slice(0, 8), 16)
  return Number.isNaN(seconds) ? 0 : seconds * 1000
}

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })

const comparators = {
  // best average first, more ratings breaks ties, unrated gems last
  top: (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.ratingCount - a.ratingCount || byName(a, b),
  newest: (a, b) => addedAt(b) - addedAt(a) || byName(a, b),
  discussed: (a, b) => (b.commentCount ?? 0) - (a.commentCount ?? 0) || byName(a, b),
  name: byName,
  // closest first by spot.distanceKm (added once the visitor shares their
  // position); gems with no place on the map go last, A – Z
  near: (a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) || byName(a, b),
}

export function sortSpots(spots, sort) {
  const compare = comparators[sort] ?? comparators[DEFAULT_SORT]
  return [...spots].sort(compare)
}
