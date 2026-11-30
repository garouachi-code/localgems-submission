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
