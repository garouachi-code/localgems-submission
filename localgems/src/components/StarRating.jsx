function StarRating({ rating, size = 'small' }) {
  if (rating === null || rating === undefined) return null

  const stars = []
  for (let i = 0; i < 5; i++) {
    const fillAmount = Math.max(0, Math.min(1, rating - i))
    stars.push(fillAmount)
  }

  return (
    <span className={`star-rating star-rating-${size}`} aria-label={`Rated ${rating} out of 5 stars`}>
      {stars.map((fillAmount, index) => (
        <span className="star" key={index} aria-hidden="true">
          ★
          {fillAmount > 0 && (
            <span className="star-fill" style={{ width: `${fillAmount * 100}%` }}>★</span>
          )}
        </span>
      ))}
      <span className="star-rating-number">{rating.toFixed(1)}</span>
    </span>
  )
}

export default StarRating
