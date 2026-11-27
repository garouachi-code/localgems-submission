import SpotCard from './SpotCard'

function SpotGrid({ spots, onToggleFavourite, onRemoveSpot, onOpenDetail }) {
  if (spots.length === 0) {
    return <p className="empty-state">No spots match this vibe yet. Try another filter.</p>
  }

  return (
    <div className="spot-grid">
      {spots.map((spot) => (
        <SpotCard
          key={spot.id}
          spot={spot}
          isFavourite={spot.isFavourite}
          onToggleFavourite={onToggleFavourite}
          onRemoveSpot={onRemoveSpot}
          onOpenDetail={onOpenDetail}
        />
      ))}
    </div>
  )
}

export default SpotGrid
