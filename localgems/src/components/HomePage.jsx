import { Suspense, lazy, useDeferredValue, useMemo } from 'react'
import { searchSpots, sortSpots } from '../data/search'
import { distanceKm } from '../data/geo'
import FeaturedGem from './FeaturedGem'
import Pillars from './Pillars'
import VibeFilterBar from './VibeFilterBar'
import CollectionToolbar from './CollectionToolbar'
import SpotGrid from './SpotGrid'
import StateMessage from './StateMessage'
import { SpotGridSkeleton } from './Skeletons'
import VibeShowcase from './VibeShowcase'

// Leaflet loads only when someone switches to the map
const GemMap = lazy(() => import('./GemMap'))

// The home route ("/"): the hero, the collection with its search, filters and
// map, and the vibes. The filter choices live in App (passed in here), so they
// are still set when you come back from a gem's page.
function HomePage({
  spots, status, onRetry, onAddGem, cardHandlers,
  query, onQueryChange, activeVibe, onChangeVibe,
  sort, onSortChange, view, onViewChange, position,
}) {
  // filter with the latest typed text without making typing itself feel slow
  const deferredQuery = useDeferredValue(query)

  // Gem of the week: the best-rated gem (ties go to the one more people rated).
  // Until anyone has rated, fall back to the hand-picked one, then any with a photo.
  const bestRated = spots
    .filter((spot) => spot.ratingCount > 0)
    .sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount)[0]
  const featuredSpot = bestRated
    ?? spots.find((spot) => spot.isFeatured)
    ?? spots.find((spot) => spot.imageUrl)

  // The collection as shown: vibe filter, then search, then the chosen order.
  // Once the visitor has shared where they are, every gem on the map knows how far it is.
  const visibleSpots = useMemo(() => {
    const inVibe = activeVibe === 'all' ? spots : spots.filter((spot) => spot.vibe === activeVibe)
    const found = searchSpots(inVibe, deferredQuery)
    const measured = position
      ? found.map((spot) => (spot.location ? { ...spot, distanceKm: distanceKm(position, spot.location) } : spot))
      : found
    return sortSpots(measured, sort)
  }, [spots, activeVibe, deferredQuery, sort, position])
  const unmappedCount = visibleSpots.filter((spot) => !spot.location).length
  const isSearching = deferredQuery.trim() !== ''
  const isFiltered = isSearching || activeVibe !== 'all'

  function clearFilters() {
    onQueryChange('')
    onChangeVibe('all')
  }

  // picking a vibe down in the showcase filters the collection and jumps up to it
  function handleSelectVibe(vibe) {
    onChangeVibe(vibe)
    document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <main>
      <FeaturedGem spot={featuredSpot} isLoading={status === 'loading'} onOpenDetail={cardHandlers.onOpenDetail} />

      <Pillars />

      <section className="collection" id="collection">
        <p className="eyebrow">The collection</p>
        <h2 className="section-title">Discover Our Hidden Gems</h2>
        <CollectionToolbar
          query={query}
          onQueryChange={onQueryChange}
          sort={sort}
          onSortChange={onSortChange}
          view={view}
          onViewChange={onViewChange}
        />
        <VibeFilterBar activeVibe={activeVibe} onChangeVibe={onChangeVibe} />

        {status === 'ready' && isFiltered && visibleSpots.length > 0 && (
          <p className="collection-summary" role="status">
            {visibleSpots.length} {visibleSpots.length === 1 ? 'gem' : 'gems'}
            {isSearching && <> matching <strong>“{deferredQuery.trim()}”</strong></>}
            {activeVibe !== 'all' && <> in <strong>{activeVibe}</strong></>}
            <button type="button" className="text-btn" onClick={clearFilters}>Clear</button>
          </p>
        )}

        {status === 'loading' && <SpotGridSkeleton />}

        {status === 'error' && (
          <StateMessage
            tone="error"
            icon="tea"
            title="The collection is taking a tea break"
            actions={<button type="button" className="btn-primary" onClick={onRetry}>Try again</button>}
          >
            We couldn’t reach the gems just now. Check your connection and try again.
            {import.meta.env.DEV && (
              <span className="state-message-hint">
                Dev tip: is the API running? <code>npm run dev</code> in <code>server/</code>
              </span>
            )}
          </StateMessage>
        )}

        {status === 'ready' && spots.length === 0 && (
          <StateMessage
            icon="gem"
            title="No gems yet"
            actions={<button type="button" className="btn-primary" onClick={onAddGem}>Share the first gem</button>}
          >
            The collection is waiting for its first find. Know a place the guidebooks missed?
          </StateMessage>
        )}

        {status === 'ready' && spots.length > 0 && visibleSpots.length === 0 && isSearching && (
          <StateMessage
            icon="key"
            title={`No gems match “${deferredQuery.trim()}”`}
            actions={(
              <>
                <button type="button" className="btn-secondary" onClick={clearFilters}>Clear search</button>
                <button type="button" className="btn-primary" onClick={onAddGem}>Share a gem</button>
              </>
            )}
          >
            {activeVibe !== 'all'
              ? `Nothing in ${activeVibe} fits that search. Try fewer words, or look across every vibe.`
              : 'Try fewer or different words, like a neighbourhood, a dish or a vibe. Or share the place you had in mind.'}
          </StateMessage>
        )}

        {status === 'ready' && spots.length > 0 && visibleSpots.length === 0 && !isSearching && (
          <StateMessage
            icon="key"
            title={`No ${activeVibe} gems yet`}
            actions={(
              <>
                <button type="button" className="btn-secondary" onClick={() => onChangeVibe('all')}>Show all gems</button>
                <button type="button" className="btn-primary" onClick={onAddGem}>Share one</button>
              </>
            )}
          >
            Nobody has shared a {activeVibe} spot so far. Be the first, or browse everything else.
          </StateMessage>
        )}

        {status === 'ready' && visibleSpots.length > 0 && view === 'grid' && (
          <SpotGrid spots={visibleSpots} {...cardHandlers} />
        )}

        {status === 'ready' && visibleSpots.length > 0 && view === 'map' && (
          <>
            <Suspense fallback={<div className="gem-map is-loading" aria-hidden="true" />}>
              <GemMap spots={visibleSpots} position={position} />
            </Suspense>
            {unmappedCount > 0 && (
              <p className="gem-map-note">
                {unmappedCount === visibleSpots.length
                  ? 'None of these gems has a place on the map yet.'
                  : `${unmappedCount} ${unmappedCount === 1 ? 'gem has' : 'gems have'} no place on the map yet, so ${unmappedCount === 1 ? 'it isn’t' : 'they aren’t'} shown.`}
                <button type="button" className="text-btn" onClick={() => onViewChange('grid')}>Show as a grid</button>
              </p>
            )}
          </>
        )}
      </section>

      <VibeShowcase
        spots={spots}
        activeVibe={activeVibe}
        onSelectVibe={handleSelectVibe}
        showCounts={status === 'ready'}
      />
    </main>
  )
}

export default HomePage
