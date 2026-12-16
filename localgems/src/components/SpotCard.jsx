import { useState } from 'react'
import { Link } from 'react-router'
import StarRating from './StarRating'
import Avatar from './Avatar'
import GemImage from './GemImage'
import { sizedImage } from '../data/images'
import { gemPath } from '../routes/paths'
import { formatDistance } from '../data/geo'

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
          <Link className="gem-card-open" to={gemPath(spot.id)}>
            <div className="gem-card-media">
              <GemImage
                src={spot.imageUrl ? sizedImage(spot.imageUrl, 800, 600) : null}
                loading="lazy"
                fallback={<span className="gem-card-emoji" aria-hidden="true">{spot.emoji}</span>}
              />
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
              {spot.distanceKm !== undefined && (
                <p className="gem-card-distance">{formatDistance(spot.distanceKm)} away</p>
              )}
              <p className="gem-card-description">{spot.description}</p>
              {spot.author && (
                <p className="gem-card-author">
                  <Avatar person={spot.author} size={22} />
                  Shared by <span>@{spot.author.username}</span>
                </p>
              )}
              {(spot.commentCount > 0 || spot.photoCount > 1) && (
                <p className="gem-card-comments">
                  {spot.commentCount > 0 && <span>💬 {spot.commentCount} {spot.commentCount === 1 ? 'comment' : 'comments'}</span>}
                  {spot.photoCount > 1 && <span>📷 {spot.photoCount} photos</span>}
                </p>
              )}
            </div>
          </Link>

          <button
            type="button"
            className={`favourite-btn${isFavourite ? ' is-active' : ''}`}
            onClick={() => onToggleFavourite(spot.id)}
            aria-pressed={isFavourite}
            aria-label={isFavourite ? `Remove ${spot.name} from favourites` : `Add ${spot.name} to favourites`}
          >
            {isFavourite ? '♥' : '♡'}
          </button>
          {spot.isMine && (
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
