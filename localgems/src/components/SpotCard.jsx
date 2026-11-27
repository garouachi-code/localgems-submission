import { useState } from 'react'
import StarRating from './StarRating'

function SpotCard({ spot, isFavourite, onToggleFavourite, onRemoveSpot, onOpenDetail }) {
  const [confirmingRemove, setConfirmingRemove] = useState(false)

  return (
    <article className="spot-card">
      <button
        type="button"
        className={`favourite-btn${isFavourite ? ' is-active' : ''}`}
        onClick={() => onToggleFavourite(spot.id)}
        aria-pressed={isFavourite}
        aria-label={isFavourite ? 'Remove from favourites' : 'Add to favourites'}
      >
        {isFavourite ? '♥' : '♡'}
      </button>
      <button
        type="button"
        className="remove-btn"
        onClick={() => setConfirmingRemove(true)}
        aria-label={`Remove ${spot.name}`}
        title="Remove this spot"
      >
        ✕
      </button>

      {confirmingRemove ? (
        <div className="spot-card-body">
          <div className="confirm-remove">
            <p>Remove this spot? This can't be undone.</p>
            <div className="confirm-remove-actions">
              <button type="button" className="btn-secondary" onClick={() => setConfirmingRemove(false)}>
                Cancel
              </button>
              <button type="button" className="btn-danger" onClick={() => onRemoveSpot(spot.id)}>
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button type="button" className="spot-card-clickable" onClick={() => onOpenDetail(spot)}>
          {spot.imageUrl && (
            <div className="spot-card-media">
              <img src={spot.imageUrl} alt={spot.name} loading="lazy" />
            </div>
          )}

          <div className="spot-card-body">
            {!spot.imageUrl && <div className="spot-card-emoji">{spot.emoji}</div>}
            <h3>{spot.name}</h3>
            <p className="spot-card-neighbourhood">{spot.neighbourhood}</p>
            <StarRating rating={spot.rating} />
            <span className={`vibe-tag vibe-${spot.vibe}`}>{spot.vibe}</span>
            <p className="spot-card-description">{spot.description}</p>
          </div>
        </button>
      )}
    </article>
  )
}

export default SpotCard
