// Rules shared by sign-up and the account page.

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const MIN_PASSWORD = 8

export const LIMITS = {
  displayName: 40,
  bio: 160,
  location: 60,
}

// Profile photos arrive already cropped and resized by the browser (256px JPEG,
// usually 10–40 KB). Anything bigger or not an image is refused.
export const AVATAR_MAX_CHARS = 200_000
export const AVATAR_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/

export function messageForDuplicate(error) {
  const field = error.keyPattern?.email ? 'email' : 'username'
  return `That ${field} is already taken.`
}

// Gem photos also arrive resized by the browser (longest side 1600px, JPEG,
// usually 150–600 KB). The base64 text is capped at ~1.4 MB (~1 MB of image).
export const PHOTO_MAX_CHARS = 1_400_000
export const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/

// Check the file's first bytes really are the image type it claims to be,
// so nothing else can be stored and served back as an "image".
export function looksLikeImage(buffer, type) {
  if (type === 'jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  if (type === 'png') return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  if (type === 'webp') return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP'
  return false
}

// Turn an uploaded photo (a data URL) into bytes ready to store.
// Returns { buffer, contentType }, or { error } when it isn't a usable image.
export function parsePhoto(photo) {
  if (typeof photo !== 'string' || photo.length > PHOTO_MAX_CHARS) {
    return { error: 'That photo is too large — please choose a smaller one.' }
  }
  const match = PHOTO_RE.exec(photo)
  if (!match) return { error: 'The photo must be a JPEG, PNG or WebP image.' }
  const [, type, base64] = match
  const buffer = Buffer.from(base64, 'base64')
  if (!looksLikeImage(buffer, type)) return { error: 'That file isn’t a valid image.' }
  return { buffer, contentType: `image/${type}` }
}

// A gem's place on the map, sent by the browser as { lat, lng }. Stored as a
// GeoJSON point (longitude first) so MongoDB can answer "what's near here".
// Returns { location } (null when none was given), or { error }.
export function parseLocation(value) {
  if (value === undefined || value === null || value === '') return { location: null }
  const lat = Number(value?.lat)
  const lng = Number(value?.lng)
  const valid = Number.isFinite(lat) && Number.isFinite(lng)
    && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
  if (!valid) return { error: 'That map pin isn’t a real place — please drop it again.' }
  // ~1 m precision is plenty, and keeps the stored numbers short
  const round = (n) => Math.round(n * 1e5) / 1e5
  return { location: { type: 'Point', coordinates: [round(lng), round(lat)] } }
}

// GeoJSON point → { lat, lng } for the browser.
export function toLatLng(location) {
  const [lng, lat] = location?.coordinates ?? []
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null
}
