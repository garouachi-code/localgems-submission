import { useParams } from 'react-router'
import SpotPage from '../components/SpotPage'

// Dynamic route /gem/:id: reads the id from the address and finds that gem in
// the collection App already has. `spot` is null while loading or if no gem
// has that id; SpotPage shows the skeleton or the "not found" state for those.
// onPatchSpot(id, changes) lets the gallery and comments update the card data.
function GemRoute({ spots, onPatchSpot, sessionProps, ...pageProps }) {
  const { id } = useParams()
  const spot = spots.find((candidate) => candidate.id === id) ?? null

  // "More like this": same vibe, best rated first
  const related = spot
    ? spots
      .filter((other) => other.vibe === spot.vibe && other.id !== spot.id)
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
      .slice(0, 3)
    : []

  return (
    <SpotPage
      key={id} // a different gem starts fresh (comments, gallery, scroll)
      spot={spot}
      related={related}
      {...pageProps}
      galleryProps={{
        ...sessionProps,
        // a new cover or photo count shows on the banner and the cards straight away
        onSpotChange: (changes) => onPatchSpot(id, changes),
      }}
      commentsProps={{
        ...sessionProps,
        onCountChange: (count) => onPatchSpot(id, { commentCount: count }),
      }}
    />
  )
}

export default GemRoute
