import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { DEFAULT_CENTER } from './geo'

// Shared Leaflet setup for every map on the site. Only the map components
// import this file, and they load lazily, so Leaflet stays out of the main bundle.
//
// Gem names and emoji are typed by people, so pins and popups are built as DOM
// nodes with textContent, never as HTML strings.

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

export function createMap(element, { center = DEFAULT_CENTER, zoom = 14, interactive = true } = {}) {
  const map = L.map(element, {
    center: [center.lat, center.lng],
    zoom,
    scrollWheelZoom: false, // the page should scroll past a map, not get stuck in it
    dragging: interactive,
    touchZoom: interactive,
    doubleClickZoom: interactive,
    boxZoom: interactive,
    keyboard: interactive,
    zoomControl: interactive,
  })
  L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map)
  // a click inside the map means "I want to use it": let the wheel zoom from then on
  if (interactive) {
    map.on('click focus', () => map.scrollWheelZoom.enable())
    map.on('mouseout', () => map.scrollWheelZoom.disable())
  }
  return map
}

function el(tag, className, text) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

// A gold pin with the gem's emoji in it.
export function gemIcon(emoji, { active = false } = {}) {
  const pin = el('span', `map-pin${active ? ' is-active' : ''}`)
  pin.append(el('span', 'map-pin-emoji', emoji || '📍'))
  return L.divIcon({ html: pin, className: 'map-pin-wrap', iconSize: [38, 46], iconAnchor: [19, 44], popupAnchor: [0, -40] })
}

// The pulsing "you are here" dot.
export function youIcon() {
  return L.divIcon({ html: el('span', 'map-you'), className: 'map-you-wrap', iconSize: [20, 20], iconAnchor: [10, 10] })
}

// Small drawn icons, in the same 1.6 stroke as the rest of the site's icons.
function svgIcon(paths, size = 14) {
  const NS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('width', size)
  svg.setAttribute('height', size)
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.6')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  svg.setAttribute('aria-hidden', 'true')
  for (const d of paths) {
    const path = document.createElementNS(NS, 'path')
    path.setAttribute('d', d)
    svg.append(path)
  }
  return svg
}

const ARROW = ['M5 12h13', 'M13 6.5 18.5 12 13 17.5']
const PIN = ['M12 20.5s-6-5.2-6-10.2a6 6 0 0 1 12 0c0 5-6 10.2-6 10.2Z', 'M12 12.2a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8Z']

// The same stars the cards use (StarRating.jsx), built as DOM.
function stars(rating, count) {
  const label = `Rated ${rating.toFixed(1)} out of 5 by ${count} ${count === 1 ? 'person' : 'people'}`
  const wrap = el('span', 'star-rating star-rating-small')
  wrap.setAttribute('role', 'img')
  wrap.setAttribute('aria-label', label)
  for (let i = 0; i < 5; i++) {
    const fill = Math.max(0, Math.min(1, rating - i))
    const star = el('span', 'star', '★')
    star.setAttribute('aria-hidden', 'true')
    if (fill > 0) {
      const inner = el('span', 'star-fill', '★')
      inner.style.width = `${fill * 100}%`
      star.append(inner)
    }
    wrap.append(star)
  }
  return wrap
}

// What opens when a pin on the collection map is clicked: a small framed
// print of the gem. The photo and its caption read like the gem cards; a gold
// mat line frames the whole thing like the site's modals.
export function gemPopup(spot, { href, distance, imageUrl }) {
  const root = el('article', 'map-popup')

  // the picture, with the name set on it like a card caption
  const media = el('a', 'map-popup-media')
  media.href = href
  media.setAttribute('aria-label', `Open ${spot.name}`)
  const emoji = el('span', 'map-popup-emoji', spot.emoji || '📍')
  emoji.setAttribute('aria-hidden', 'true')
  media.append(emoji)
  if (imageUrl) {
    const img = el('img')
    img.src = imageUrl
    img.alt = ''
    img.decoding = 'async'
    img.width = 544
    img.height = 340
    img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true })
    img.addEventListener('error', () => img.remove(), { once: true }) // the emoji stays behind it
    media.append(img)
  }
  media.append(el('span', `map-popup-vibe vibe-${spot.vibe}`, spot.vibe))

  const caption = el('span', 'map-popup-caption')
  caption.append(el('span', 'map-popup-name', spot.name))
  caption.append(el('span', 'map-popup-place', spot.neighbourhood))
  media.append(caption)
  root.append(media)

  // the curator's note
  const body = el('div', 'map-popup-body')
  if (spot.description) body.append(el('p', 'map-popup-note', spot.description))

  const rule = el('span', 'map-popup-rule')
  rule.setAttribute('aria-hidden', 'true')
  body.append(rule)

  const facts = el('div', 'map-popup-facts')
  if (spot.ratingCount > 0) {
    const score = el('span', 'map-popup-score')
    score.append(stars(spot.rating, spot.ratingCount))
    score.append(el('span', 'map-popup-score-number', spot.rating.toFixed(1)))
    score.append(el('span', 'map-popup-score-count', `· ${spot.ratingCount} ${spot.ratingCount === 1 ? 'rating' : 'ratings'}`))
    facts.append(score)
  } else {
    facts.append(el('span', 'map-popup-unrated', 'Not rated yet'))
  }
  if (distance) {
    const away = el('span', 'map-popup-distance')
    away.append(svgIcon(PIN, 13), document.createTextNode(distance))
    facts.append(away)
  }
  body.append(facts)
  root.append(body)

  const open = el('a', 'map-popup-open')
  open.href = href
  open.append(el('span', null, 'Visit this gem'), svgIcon(ARROW, 15))
  root.append(open)
  return root
}

export const POPUP_OPTIONS = {
  className: 'gem-popup',
  minWidth: 272,
  maxWidth: 272,
  autoPanPadding: [28, 28],
}

export { L }
