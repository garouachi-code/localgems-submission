// Distances and places, for "Nearest to me" and the maps.
// Points are { lat, lng } in degrees.

// Where maps open when there's nothing better to show: the Tunis Medina.
export const DEFAULT_CENTER = { lat: 36.7992, lng: 10.1706 }

const EARTH_RADIUS_KM = 6371
const toRadians = (degrees) => (degrees * Math.PI) / 180

// Straight-line ("as the crow flies") distance in kilometres.
export function distanceKm(a, b) {
  const dLat = toRadians(b.lat - a.lat)
  const dLng = toRadians(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h))
}

// "350 m", "1.2 km", "14 km"
export function formatDistance(km) {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`
  if (km < 10) return `${km.toFixed(1)} km`
  return `${Math.round(km)} km`
}

// Directions from wherever the visitor is, in their usual maps app.
export function directionsUrl({ lat, lng }) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
}
