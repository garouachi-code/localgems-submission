import { useState } from 'react'
import StarRating from './StarRating'
import Avatar from './Avatar'
import { sizedImage } from '../data/images'
import { gemHref } from '../hooks/useRoute'

// onOpenDetail is accepted for compatibility; the card is a plain link to the gem's page.
function SpotCard({ spot, isFavourite, onToggleFavourite, onRemoveSpot }) {
  const [confirmingRemove, setConfirmingRemove] = useState(false)

  return (
    <article className="gem-card">
      {confirmingRemove ? (
        <div className="confirm-remove">
          <p className="confirm-remove-title">Remove {spot.name}?</p>
          <p>This can&rsquo;t be undone.</p>
          <div className="confirm-remove-actions">
            <button type="button" className="btn-secondary" onClick={() => setConfirmingRemove(false)}>
              Keep it
            </button>
            <button type="button" className="btn-danger" onClick={() => onRemoveSpot(spot.id)}>
              Remove
            </button>
          </div>
        </div>
      ) : (
        <>
          <a className="gem-card-open" href={gemHref(spot.id)}>
            <div className="gem-card-media">
              {spot.imageUrl ? (
                <img src={sizedImage(spot.imageUrl, 800, 600)} alt="" loading="lazy" />
              ) : (
                <span className="gem-card-emoji" aria-hidden="true">{spot.emoji}</span>
              )}
              <div className="gem-card-caption">
                <h3>{spot.name}</h3>
                <p>{spot.neighbourhood}</p>
              </div>
            </div>
            <div className="gem-card-body">
              <div className="gem-card-meta">
                <StarRating rating={spot.rating} count={spot.ratingCount} />
                <span className={`vibe-tag vibe-${spot.vibe}`}>{spot.vibe}</span>
              </div>
              <p className="gem-card-description">{spot.description}</p>
              {spot.author && (
                <p className="gem-card-author">
                  <Avatar person={spot.author} size={22} />
                  Shared by <span>@{spot.author.username}</span>
                </p>
              )}
            </div>
          </a>

          <button
            type="button"
            className={`favourite-btn${isFavourite ? ' is-active' : ''}`}
            onClick={() => onToggleFavourite(spot.id)}
            aria-pressed={isFavourite}
            aria-label={isFavourite ? `Remove ${spot.name} from favourites` : `Add ${spot.name} to favourites`}
          >
            {isFavourite ? '♥' : '♡'}
          </button>
          {spot.canDelete && (
            <button
              type="button"
              className="remove-btn"
              onClick={() => setConfirmingRemove(true)}
              aria-label={`Remove ${spot.name}`}
              title="Remove this gem"
            >
              ✕
            </button>
          )}
        </>
      )}
    </article>
  )
}

export default SpotCard
