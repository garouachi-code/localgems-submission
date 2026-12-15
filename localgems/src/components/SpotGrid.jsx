import { useCallback, useEffect, useRef, useState } from 'react'
import SpotCard from './SpotCard'

// A scroll-snap carousel: swipe or scroll on touch, arrows and dots elsewhere.
function SpotGrid({ spots, onToggleFavourite, onRemoveSpot, onOpenDetail }) {
  const trackRef = useRef(null)
  const [page, setPage] = useState(0)
  const [pageCount, setPageCount] = useState(1)

  const measure = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    const { scrollLeft, scrollWidth, clientWidth } = track
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0
    const step = clientWidth + gap
    const pages = Math.max(1, Math.ceil((scrollWidth + gap) / step - 0.01))
    const atEnd = scrollLeft + clientWidth >= scrollWidth - 4
    setPageCount(pages)
    setPage(atEnd ? pages - 1 : Math.round(scrollLeft / step))
  }, [])

  // Back to the first page only when the gems shown (or their order) change:
  // a new search, filter or sort. Favouriting a card shouldn't jump the carousel.
  const listKey = spots.map((spot) => spot.id).join(',')

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    track.scrollTo({ left: 0 })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(track)
    return () => observer.disconnect()
  }, [listKey, measure])

  function goTo(nextPage) {
    const track = trackRef.current
    if (!track) return
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0
    track.scrollTo({ left: nextPage * (track.clientWidth + gap), behavior: 'smooth' })
  }

  if (spots.length === 0) {
    return <p className="empty-state">No gems match this vibe yet. Try another one.</p>
  }

  return (
    <div className="carousel">
      <div className="carousel-track" ref={trackRef} onScroll={measure}>
        {spots.map((spot) => (
          <SpotCard
            key={spot.id}
            spot={spot}
            isFavourite={spot.isFavourite}
            onToggleFavourite={onToggleFavourite}
            onRemoveSpot={onRemoveSpot}
            onOpenDetail={onOpenDetail}
          />
        ))}
      </div>

      {pageCount > 1 && (
        <>
          <button
            type="button"
            className="carousel-arrow is-prev"
            onClick={() => goTo(page - 1)}
            disabled={page === 0}
            aria-label="Previous gems"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M14.5 5.5 8 12l6.5 6.5" />
            </svg>
          </button>
          <button
            type="button"
            className="carousel-arrow is-next"
            onClick={() => goTo(page + 1)}
            disabled={page === pageCount - 1}
            aria-label="Next gems"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M9.5 5.5 16 12l-6.5 6.5" />
            </svg>
          </button>

          <div className="carousel-dots">
            {Array.from({ length: pageCount }, (_, index) => (
              <button
                key={index}
                type="button"
                className={`carousel-dot${index === page ? ' is-active' : ''}`}
                onClick={() => goTo(index)}
                aria-label={`Show page ${index + 1} of ${pageCount}`}
                aria-current={index === page ? 'true' : undefined}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export default SpotGrid
