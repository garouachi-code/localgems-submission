import { VIBES } from './spots'

// These mirror the server's rules in server/validation.js (SPOT_FIELD_MAX, MENU_MAX),
// so the form can say "too long" before the request is ever sent.
export const GEM_LIMITS = {
  name: 80,
  neighbourhood: 60,
  emoji: 16,
  description: 600,
  address: 160,
  notes: 500,
  hours: 120,
}
export const MENU_LIMITS = { items: 30, item: 100 }

const REQUIRED = {
  name: 'Please give this gem a name.',
  neighbourhood: 'Please say which neighbourhood it is in.',
  description: 'Please describe what makes this place special.',
}

// Checks the form's text values (pure function: values in, errors out).
// Returns an object like { name: 'message' }; an empty object means all good.
export function validateGem(values) {
  const errors = {}

  for (const [field, message] of Object.entries(REQUIRED)) {
    if (!values[field].trim()) errors[field] = message
  }

  // the server trims before counting, so we do too
  for (const [field, max] of Object.entries(GEM_LIMITS)) {
    if (!errors[field] && values[field].trim().length > max) {
      errors[field] = `Please keep this to ${max} characters or fewer.`
    }
  }

  if (!VIBES.includes(values.vibe)) errors.vibe = 'Please choose one of the vibes.'

  // blank lines are ignored, like on the server
  const menuLines = values.menu.split('\n').map((line) => line.trim()).filter(Boolean)
  if (menuLines.length > MENU_LIMITS.items) {
    errors.menu = `The menu can have up to ${MENU_LIMITS.items} lines.`
  } else if (menuLines.some((line) => line.length > MENU_LIMITS.item)) {
    errors.menu = `Each menu line can be up to ${MENU_LIMITS.item} characters.`
  }

  return errors
}
