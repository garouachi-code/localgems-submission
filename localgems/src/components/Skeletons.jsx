// Placeholders shaped like the real content, shown while it loads, so the
// page doesn't jump when the data arrives. Hidden from screen readers; each
// group announces itself once with a visually hidden label instead.

function Line({ width = '100%', className = '' }) {
  return <span className={`skeleton skeleton-line ${className}`} style={{ width }} />
}

export function SpotCardSkeleton() {
  return (
    <div className="gem-card is-skeleton" aria-hidden="true">
      <div className="gem-card-media skeleton" />
      <div className="gem-card-body">
        <div className="gem-card-meta">
          <Line width="38%" />
          <Line width="22%" />
        </div>
        <Line />
        <Line width="80%" />
        <Line width="46%" className="is-small" />
      </div>
    </div>
  )
}

export function SpotGridSkeleton({ count = 3, label = 'Loading the gems' }) {
  return (
    <div className="carousel" aria-busy="true">
      <span className="visually-hidden" role="status">{label}…</span>
      <div className="carousel-track is-skeleton">
        {Array.from({ length: count }, (_, index) => <SpotCardSkeleton key={index} />)}
      </div>
    </div>
  )
}

export function SpotPageSkeleton() {
  return (
    <div className="gem-page-skeleton" aria-busy="true">
      <span className="visually-hidden" role="status">Loading this gem…</span>
      <div className="gem-banner skeleton" aria-hidden="true" />
      <div className="skeleton-stack" aria-hidden="true">
        <Line width="30%" className="is-title" />
        <Line />
        <Line width="92%" />
        <Line width="64%" />
      </div>
    </div>
  )
}

export function CommentsSkeleton({ count = 2 }) {
  return (
    <div className="comments-skeleton" aria-busy="true">
      <span className="visually-hidden" role="status">Loading the comments…</span>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="comment-skeleton" aria-hidden="true">
          <span className="skeleton skeleton-avatar" />
          <div className="skeleton-stack">
            <Line width="28%" className="is-small" />
            <Line width={index % 2 ? '70%' : '90%'} />
            <Line width={index % 2 ? '40%' : '55%'} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function AccountSkeleton() {
  return (
    <div className="account-skeleton" aria-busy="true">
      <span className="visually-hidden" role="status">Loading your account…</span>
      <div className="account-skeleton-head" aria-hidden="true">
        <span className="skeleton skeleton-avatar is-large" />
        <div className="skeleton-stack">
          <Line width="40%" className="is-title" />
          <Line width="24%" className="is-small" />
        </div>
      </div>
      <div className="skeleton account-skeleton-panel" aria-hidden="true" />
    </div>
  )
}
