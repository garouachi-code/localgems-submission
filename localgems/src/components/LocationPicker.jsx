import { useEffect, useRef, useState } from 'react'
import { createMap, gemIcon, L } from '../data/map'
import { usePosition } from '../hooks/usePosition'

// Drop a pin for a new gem: click the map (or drag the pin), or use where you
// are right now. value: { lat, lng } or null. onChange(next | null).
function LocationPicker({ value, onChange, emoji }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const onChangeRef = useRef(onChange)
  const { status, locate } = usePosition()
  const [message, setMessage] = useState('')

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    const map = createMap(containerRef.current, { zoom: 14 })
    mapRef.current = map
    map.on('click', (event) => {
      onChangeRef.current({ lat: event.latlng.lat, lng: event.latlng.lng })
    })
    // the modal animates in, so the map's size is only known after it settles
    const resize = setTimeout(() => map.invalidateSize(), 350)
    return () => {
      clearTimeout(resize)
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
  }, [])

  // keep the pin where the form says it is
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!value) {
      markerRef.current?.remove()
      markerRef.current = null
      return
    }
    const latLng = [value.lat, value.lng]
    if (markerRef.current) {
      markerRef.current.setLatLng(latLng)
    } else {
      markerRef.current = L.marker(latLng, { icon: gemIcon(emoji, { active: true }), draggable: true, autoPan: true })
        .on('dragend', (event) => {
          const { lat, lng } = event.target.getLatLng()
          onChangeRef.current({ lat, lng })
        })
        .addTo(map)
    }
  }, [value, emoji])

  // the emoji typed in the form shows in the pin
  useEffect(() => {
    markerRef.current?.setIcon(gemIcon(emoji, { active: true }))
  }, [emoji])

  async function useMyLocation() {
    setMessage('')
    try {
      const here = await locate()
      onChange(here)
      mapRef.current?.setView([here.lat, here.lng], 17)
    } catch (error) {
      setMessage(error.message)
    }
  }

  return (
    <div className="location-picker">
      <div ref={containerRef} className="location-picker-map" role="application" aria-label="Map: click to place the gem" />
      <div className="location-picker-bar">
        <span className="location-picker-hint" role="status">
          {message || (value
            ? 'Pinned. Drag the pin to fine-tune it.'
            : 'Click the map where the gem is.')}
        </span>
        <button type="button" className="btn-secondary" onClick={useMyLocation} disabled={status === 'locating'}>
          {status === 'locating' ? 'Finding you…' : 'Use my location'}
        </button>
        {value && (
          <button type="button" className="text-btn" onClick={() => onChange(null)}>Remove pin</button>
        )}
      </div>
    </div>
  )
}

export default LocationPicker
