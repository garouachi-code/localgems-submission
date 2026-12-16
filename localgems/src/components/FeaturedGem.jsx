import Wordmark from './Wordmark'
import SectionLink from '../routes/SectionLink'
import GemImage from './GemImage'
import { sizedImage } from '../data/images'

// The hero: the welcome line on the left, the gem of the week on the right.
// The words render straight away; the photo arrives with the data (a soft
// shimmer holds its place meanwhile, and the wordmark stands in if it fails).
function FeaturedGem({ spot, isLoading = false, onOpenDetail }) {
  const placeholder = (
    <div className={`hero-visual-empty${isLoading ? ' is-loading' : ''}`}>
      <Wordmark size="hero" />
    </div>
  )

  return (
    <section className="hero" id="discover">
      <div className="hero-copy">
        <p className="eyebrow">Where the guidebooks end</p>
        <h1>
          Welcome to the City&rsquo;s <em>Hidden Gems</em>
        </h1>
        <p className="hero-lede">
          Courtyard cafés, unmarked bathhouses and rooftop terraces, shared by the
          people who actually go there.
        </p>
        <SectionLink section="collection" className="btn-primary">Explore the gems</SectionLink>
      </div>

      <figure className="hero-visual">
        <GemImage
          src={spot?.imageUrl ? sizedImage(spot.imageUrl, 1400, 1000) : null}
          alt={spot?.name}
          fallback={placeholder}
        />

        {spot && (
          <button type="button" className="hero-plaque" onClick={() => onOpenDetail(spot)}>
            <span className="eyebrow">Gem of the week</span>
            <strong>{spot.name}</strong>
            <span className="hero-plaque-place">
              {spot.neighbourhood}
              {spot.ratingCount > 0 && (
                <span className="hero-plaque-score">
                  {' · '}★ {spot.rating.toFixed(1)}
                  <span> ({spot.ratingCount} {spot.ratingCount === 1 ? 'rating' : 'ratings'})</span>
                </span>
              )}
            </span>
          </button>
        )}
      </figure>
    </section>
  )
}

export default FeaturedGem
