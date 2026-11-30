import Wordmark from './Wordmark'
import { sizedImage } from '../data/images'

// The hero: the welcome line on the left, the gem of the week on the right.
// The words render straight away; the photo arrives with the data.
function FeaturedGem({ spot, onOpenDetail }) {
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
        <a href="#collection" className="btn-primary">Explore the gems</a>
      </div>

      <figure className="hero-visual">
        {spot?.imageUrl ? (
          <img src={sizedImage(spot.imageUrl, 1400, 1000)} alt={spot.name} />
        ) : (
          <div className="hero-visual-empty">
            <Wordmark size="hero" />
          </div>
        )}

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
