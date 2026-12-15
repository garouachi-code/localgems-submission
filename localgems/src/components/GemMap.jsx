import { useEffect, useRef } from 'react'
import { createMap, gemIcon, gemPopup, youIcon, POPUP_OPTIONS, L } from '../data/map'
import { formatDistance } from '../data/geo'
import { sizedImage } from '../data/images'
import { gemPath, hashHref } from '../routes/paths'

// The collection as pins on a map. `spots` is what the grid would show
// (same vibe filter, search and order); gems without a location are skipped.
// `position` is the visitor's own spot, once they've shared it.
function GemMap({ spots, position }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const pinsRef = useRef(null)
  const youRef = useRef(null)

  // create the map once (and tear it down cleanly: StrictMode mounts twice in dev)
  useEffect(() => {
    const map = createMap(containerRef.current, { zoom: 13 })
    mapRef.current = map
    pinsRef.current = L.layerGroup().addTo(map)
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  // redraw the pins whenever the filtered collection changes, and frame them
  useEffect(() => {
    const map = mapRef.current
    const pins = pinsRef.current
    if (!map) return
    pins.clearLayers()

    const points = []
    for (const spot of spots) {
      if (!spot.location) continue
      const { lat, lng } = spot.location
      points.push([lat, lng])
      const marker = L.marker([lat, lng], { icon: gemIcon(spot.emoji), title: spot.name, keyboard: true, riseOnHover: true })
      marker
        .bindPopup(() => gemPopup(spot, {
          href: hashHref(gemPath(spot.id)),
          imageUrl: spot.imageUrl ? sizedImage(spot.imageUrl, 544, 340) : null,
          distance: spot.distanceKm !== undefined ? `${formatDistance(spot.distanceKm)} away` : null,
        }), POPUP_OPTIONS)
        // the open gem's pin turns gold, so it's clear which one you're reading
        .on('popupopen', () => marker.setIcon(gemIcon(spot.emoji, { active: true })))
        .on('popupclose', () => marker.setIcon(gemIcon(spot.emoji)))
        .addTo(pins)
    }

    if (points.length === 1) {
      map.setView(points[0], 15)
    } else if (points.length > 1) {
      map.fitBounds(points, { padding: [48, 48], maxZoom: 16 })
    }
  }, [spots])

  // the "you are here" dot
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    youRef.current?.remove()
    youRef.current = position
      ? L.marker([position.lat, position.lng], { icon: youIcon(), title: 'You are here', interactive: false, zIndexOffset: -100 }).addTo(map)
      : null
  }, [position])

  return <div ref={containerRef} className="gem-map" role="region" aria-label="Map of the gems" />
}

export default GemMap
