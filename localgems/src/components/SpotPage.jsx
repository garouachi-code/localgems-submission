import { Suspense, lazy, useState } from 'react'
import { Link } from 'react-router'
import SectionLink from '../routes/SectionLink'
import StarRating from './StarRating'
import StarInput from './StarInput'
import Avatar from './Avatar'
import SpotCard from './SpotCard'
import Comments from './Comments'
import GemGallery from './GemGallery'
import GemImage from './GemImage'
import StateMessage from './StateMessage'
import { SpotPageSkeleton } from './Skeletons'
import { sizedImage } from '../data/images'
import { directionsUrl } from '../data/geo'
import { timeAgo, fullDate } from '../data/time'
import { profilePath } from '../routes/paths'

// Leaflet loads only on gems that have a place on the map
const SpotMiniMap = lazy(() => import('./SpotMiniMap'))

function BackLink() {
  return (
    <SectionLink section="collection" className="back-link">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M14.5 5.5 8 12l6.5 6.5" />
      </svg>
      All gems
    </SectionLink>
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
function SpotPage({ spot, status, onRetry, related, onToggleFavourite, onRate, onClearRating, onRemove, onReport, onEdit, cardHandlers, commentsProps, galleryProps }) {
  const [confirmingRemove, setConfirmingRemove] = useState(false)

  if (!spot) {
    return (
      <main className="gem-page">
        <BackLink />
        {status === 'loading' && <SpotPageSkeleton />}
        {status === 'error' && (
          <StateMessage
            tone="error"
            icon="tea"
            title="This gem is out of reach"
            actions={<button type="button" className="btn-primary" onClick={onRetry}>Try again</button>}
          >
            We couldn’t load it just now. Check your connection and try again.
          </StateMessage>
        )}
        {status === 'ready' && (
          <StateMessage
            icon="door"
            title="This gem has moved on"
            actions={<SectionLink section="collection" className="btn-primary">Browse all gems</SectionLink>}
          >
            We couldn’t find it. It may have been removed by the person who shared it, or the link is mistyped.
          </StateMessage>
        )}
      </main>
    )
  }

  const authorName = spot.author ? (spot.author.displayName || spot.author.username) : null

  return (
    <main className="gem-page">
      <BackLink />

      <header className={`gem-banner${spot.imageUrl ? '' : ' is-plain'}`}>
        <GemImage
          src={spot.imageUrl ? sizedImage(spot.imageUrl, 1600, 900) : null}
          alt={spot.name}
          fallback={<span className="gem-banner-emoji" aria-hidden="true">{spot.emoji}</span>}
        />
        <div className="gem-banner-text">
          <span className="gem-banner-place">{spot.neighbourhood}</span>
          <h1>{spot.name}</h1>
          <div className="gem-banner-meta">
            <span className={`vibe-tag vibe-${spot.vibe}`}>{spot.vibe}</span>
            <StarRating rating={spot.rating} count={spot.ratingCount} size="large" />
            <button
              type="button"
              className="gem-banner-comments"
              onClick={() => document.getElementById('comments-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              💬 {spot.commentCount ?? 0} {(spot.commentCount ?? 0) === 1 ? 'comment' : 'comments'}
            </button>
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
                Shared by{' '}
                <Link className="person-link" to={profilePath(spot.author.username)}>
                  <strong>{authorName}</strong>{' '}
                  <span className="spot-detail-handle">@{spot.author.username}</span>
                </Link>
              </span>
            </p>
          )}

          {spot.editedAt && (
            <p className="gem-edited">
              Updated <time dateTime={spot.editedAt} title={fullDate(spot.editedAt)}>{timeAgo(spot.editedAt)}</time>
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

          <GemGallery spot={spot} {...galleryProps} />

          <Comments spotId={spot.id} {...commentsProps} />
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

            {spot.location && (
              <div className="gem-aside-block gem-where">
                <Suspense fallback={<div className="gem-mini-map is-loading" aria-hidden="true" />}>
                  <SpotMiniMap location={spot.location} emoji={spot.emoji} name={spot.name} />
                </Suspense>
                <a className="gem-directions" href={directionsUrl(spot.location)} target="_blank" rel="noopener noreferrer">
                  Get directions ↗
                </a>
              </div>
            )}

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

              {spot.canEdit && (
                <button type="button" className="btn-secondary" onClick={() => onEdit(spot)}>
                  Edit this gem
                </button>
              )}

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

              {!spot.canDelete && (
                <button
                  type="button"
                  className="text-btn gem-report"
                  onClick={() => onReport({ type: 'spot', id: spot.id, label: spot.name })}
                >
                  Report a problem with this gem
                </button>
              )}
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
