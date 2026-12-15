import { useEffect, useRef } from 'react'
import { createMap, gemIcon, L } from '../data/map'

// A small, still map on a gem's page showing where it is.
function SpotMiniMap({ location, emoji, name }) {
  const containerRef = useRef(null)
  // the spot object is replaced on every rating or favourite; only redraw when the place moves
  const { lat, lng } = location

  useEffect(() => {
    const map = createMap(containerRef.current, { center: { lat, lng }, zoom: 16, interactive: false })
    L.marker([lat, lng], { icon: gemIcon(emoji, { active: true }), title: name, interactive: false }).addTo(map)
    return () => map.remove()
  }, [lat, lng, emoji, name])

  return <div ref={containerRef} className="gem-mini-map" role="img" aria-label={`Map showing where ${name} is`} />
}

export default SpotMiniMap
