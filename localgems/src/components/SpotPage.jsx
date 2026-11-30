import { useState } from 'react'
import StarRating from './StarRating'
import StarInput from './StarInput'
import Avatar from './Avatar'
import SpotCard from './SpotCard'
import { sizedImage } from '../data/images'

function BackLink() {
  return (
    <a href="#collection" className="back-link">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M14.5 5.5 8 12l6.5 6.5" />
      </svg>
      All gems
    </a>
  )
}

function Menu({ items }) {
  return (
    <ul className="spot-detail-menu">
      {items.map((item, index) => {
        const [dish, price] = item.split(/\s+[—–-]\s+/)
        return (
          <li key={index}>
            <span>{dish}</span>
            {price && (
              <>
                <span className="menu-leader" aria-hidden="true" />
                <span className="menu-price">{price}</span>
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}

// A gem's own page: #/gem/<id>
function SpotPage({ spot, status, related, onToggleFavourite, onRate, onClearRating, onRemove, cardHandlers }) {
  const [confirmingRemove, setConfirmingRemove] = useState(false)

  if (!spot) {
    return (
      <main className="gem-page">
        <BackLink />
        <p className="empty-state">
          {status === 'loading' && 'Finding this gem…'}
          {status === 'error' && 'The collection is resting. Make sure the backend is running.'}
          {status === 'ready' && 'This gem couldn’t be found. It may have been removed by the person who shared it.'}
        </p>
      </main>
    )
  }

  const authorName = spot.author ? (spot.author.displayName || spot.author.username) : null

  return (
    <main className="gem-page">
      <BackLink />

      <header className={`gem-banner${spot.imageUrl ? '' : ' is-plain'}`}>
        {spot.imageUrl ? (
          <img src={sizedImage(spot.imageUrl, 1600, 900)} alt={spot.name} />
        ) : (
          <span className="gem-banner-emoji" aria-hidden="true">{spot.emoji}</span>
        )}
        <div className="gem-banner-text">
          <span className="gem-banner-place">{spot.neighbourhood}</span>
          <h1>{spot.name}</h1>
          <div className="gem-banner-meta">
            <span className={`vibe-tag vibe-${spot.vibe}`}>{spot.vibe}</span>
            <StarRating rating={spot.rating} count={spot.ratingCount} size="large" />
          </div>
        </div>
      </header>

      <div className="gem-layout">
        <article className="gem-main">
          <p className="gem-lede">{spot.description}</p>

          {spot.author && (
            <p className="spot-detail-author">
              <Avatar person={spot.author} size={40} />
              <span>
                Shared by <strong>{authorName}</strong>{' '}
                <span className="spot-detail-handle">@{spot.author.username}</span>
              </span>
            </p>
          )}

          {spot.notes && (
            <section className="gem-section gem-note">
              <h2>Insider note</h2>
              <blockquote>{spot.notes}</blockquote>
            </section>
          )}

          {spot.menu?.length > 0 && (
            <section className="gem-section">
              <h2>Menu</h2>
              <Menu items={spot.menu} />
            </section>
          )}
        </article>

        <aside className="gem-aside">
          <div className="gem-card-panel">
            <div className="gem-score">
              {spot.ratingCount > 0 ? (
                <>
                  <span className="gem-score-number">{spot.rating.toFixed(1)}</span>
                  <span className="gem-score-detail">
                    <StarRating rating={spot.rating} count={spot.ratingCount} />
                    <span>
                      from {spot.ratingCount} {spot.ratingCount === 1 ? 'rating' : 'ratings'}
                    </span>
                  </span>
                </>
              ) : (
                <span className="gem-score-empty">No ratings yet. Be the first.</span>
              )}
            </div>

            <div className="gem-aside-block spot-detail-rate">
              <h2>{spot.myRating ? 'Your rating' : 'Been here? Rate it'}</h2>
              <StarInput
                value={spot.myRating}
                onChange={(stars) => onRate(spot.id, stars)}
                label={`Your rating for ${spot.name}`}
                size="medium"
              />
              {spot.myRating && (
                <button type="button" className="text-btn" onClick={() => onClearRating(spot.id)}>
                  Remove my rating
                </button>
              )}
            </div>

            {(spot.address || spot.hours) && (
              <dl className="gem-aside-block gem-facts">
                {spot.address && (
                  <div>
                    <dt>Location</dt>
                    <dd>{spot.address}</dd>
                  </div>
                )}
                {spot.hours && (
                  <div>
                    <dt>Hours</dt>
                    <dd>{spot.hours}</dd>
                  </div>
                )}
              </dl>
            )}

            <div className="gem-aside-actions">
              <button
                type="button"
                className={spot.isFavourite ? 'btn-primary' : 'btn-secondary'}
                onClick={() => onToggleFavourite(spot.id)}
                aria-pressed={spot.isFavourite}
              >
                {spot.isFavourite ? '♥ Saved' : '♡ Save to favourites'}
              </button>

              {spot.canDelete && (confirmingRemove ? (
                <div className="gem-remove-confirm">
                  <p>Remove this gem for good?</p>
                  <div>
                    <button type="button" className="btn-secondary" onClick={() => setConfirmingRemove(false)}>
                      Keep it
                    </button>
                    <button type="button" className="btn-danger" onClick={() => onRemove(spot.id)}>
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" className="text-btn gem-remove" onClick={() => setConfirmingRemove(true)}>
                  Remove this gem
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="gem-related">
          <h2 className="section-title is-ruled">More {spot.vibe} gems</h2>
          <div className="account-spot-grid">
            {related.map((other) => (
              <SpotCard key={other.id} spot={other} isFavourite={other.isFavourite} {...cardHandlers} />
            ))}
          </div>
        </section>
      )}
    </main>
  )
}

export default SpotPage
