import StarRating from './StarRating'

function SpotDetail({ spot, isFavourite, onClose, onToggleFavourite }) {
  if (!spot) return null

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal spot-detail" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
          ✕
        </button>

        {spot.imageUrl && (
          <div className="spot-detail-media">
            <img src={spot.imageUrl} alt={spot.name} />
          </div>
        )}

        <div className="spot-detail-body">
          <div className="spot-detail-heading">
            {!spot.imageUrl && <span className="spot-detail-emoji">{spot.emoji}</span>}
            <div>
              <h2>{spot.name}</h2>
              <p className="spot-card-neighbourhood">{spot.neighbourhood}</p>
            </div>
            <button
              type="button"
              className={`favourite-btn static${isFavourite ? ' is-active' : ''}`}
              onClick={() => onToggleFavourite(spot.id)}
              aria-pressed={isFavourite}
              aria-label={isFavourite ? 'Remove from favourites' : 'Add to favourites'}
            >
              {isFavourite ? '♥' : '♡'}
            </button>
          </div>

          <div className="spot-detail-meta-row">
            <span className={`vibe-tag vibe-${spot.vibe}`}>{spot.vibe}</span>
            <StarRating rating={spot.rating} size="large" />
          </div>

          <p className="spot-detail-description">{spot.description}</p>

          {spot.address && (
            <div className="spot-detail-section">
              <h3>Location</h3>
              <p>{spot.address}</p>
            </div>
          )}

          {spot.hours && (
            <div className="spot-detail-section">
              <h3>Hours</h3>
              <p>{spot.hours}</p>
            </div>
          )}

          {spot.notes && (
            <div className="spot-detail-section">
              <h3>Insider note</h3>
              <p>{spot.notes}</p>
            </div>
          )}

          {spot.menu?.length > 0 && (
            <div className="spot-detail-section">
              <h3>Menu</h3>
              <ul className="spot-detail-menu">
                {spot.menu.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default SpotDetail
