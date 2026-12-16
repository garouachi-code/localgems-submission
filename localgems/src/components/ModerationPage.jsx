import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import SectionLink from '../routes/SectionLink'
import Avatar from './Avatar'
import StateMessage from './StateMessage'
import { fetchReports, resolveReport } from '../data/api'
import { reasonLabel } from '../data/reports'
import { gemPath, profilePath } from '../routes/paths'
import { timeAgo, fullDate } from '../data/time'

function personName(person) {
  return person ? (person.displayName || person.username) : null
}

// One reported gem or comment, with what people said and the two decisions.
function ReportItem({ item, onResolve }) {
  const [confirmingRemove, setConfirmingRemove] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const isComment = item.targetType === 'comment'
  const isPhoto = item.targetType === 'photo'
  const noun = isComment ? (item.comment.isReply ? 'reply' : 'comment') : isPhoto ? 'photo' : 'gem'
  const reasons = Object.entries(item.reasons).sort((a, b) => b[1] - a[1])

  async function decide(action) {
    setIsBusy(true)
    const done = await onResolve(item, action)
    if (!done) setIsBusy(false) // on success the item leaves the list
  }

  return (
    <li className="report-item">
      <div className="report-item-head">
        <span className={`report-kind is-${item.targetType}`}>{isComment ? 'Comment' : isPhoto ? 'Photo' : 'Gem'}</span>
        <span className="report-count">
          {item.reportCount} {item.reportCount === 1 ? 'report' : 'reports'}
        </span>
        <span className="report-when" title={fullDate(item.lastReportedAt)}>
          last {timeAgo(item.lastReportedAt)}
        </span>
      </div>

      <div className="report-content">
        {isPhoto ? (
          <div className="report-photo">
            <a href={item.photo.url} target="_blank" rel="noopener noreferrer" aria-label="Open the photo full size">
              <img src={item.photo.url} alt="" loading="lazy" />
            </a>
            <div>
              {item.photo.caption && <blockquote className="report-quote">{item.photo.caption}</blockquote>}
              <p className="report-context">
                {item.author ? <>Added by <Link className="person-link" to={profilePath(item.author.username)}><strong>{personName(item.author)}</strong> <span>@{item.author.username}</span></Link></> : 'Added by a former member'}
                {' '}to <Link to={gemPath(item.spot.id)}>{item.spot.emoji} {item.spot.name}</Link>
              </p>
            </div>
          </div>
        ) : isComment ? (
          <>
            <blockquote className="report-quote">{item.comment.text}</blockquote>
            <p className="report-context">
              {item.author ? <>By <Link className="person-link" to={profilePath(item.author.username)}><strong>{personName(item.author)}</strong> <span>@{item.author.username}</span></Link></> : 'By a former member'}
              {' '}on <Link to={gemPath(item.spot.id)}>{item.spot.emoji} {item.spot.name}</Link>
            </p>
          </>
        ) : (
          <>
            <Link className="report-gem-name" to={gemPath(item.spot.id)}>
              <span aria-hidden="true">{item.spot.emoji}</span> {item.spot.name}
            </Link>
            <p className="report-gem-desc">{item.spot.description}</p>
            <p className="report-context">
              {item.spot.neighbourhood}
              {' · '}
              {item.author
                ? <>Shared by <Link className="person-link" to={profilePath(item.author.username)}><strong>{personName(item.author)}</strong> <span>@{item.author.username}</span></Link></>
                : 'One of the original gems'}
            </p>
          </>
        )}
        {item.author && <Avatar person={item.author} size={34} />}
      </div>

      <ul className="report-reasons-list" aria-label="Reasons given">
        {reasons.map(([reason, count]) => (
          <li key={reason}>
            {reasonLabel(reason)}
            {count > 1 && <span className="report-reason-count">×{count}</span>}
          </li>
        ))}
      </ul>

      {item.notes.length > 0 && (
        <ul className="report-notes" aria-label="What reporters wrote">
          {item.notes.map((note, index) => (
            <li key={index}>
              <span className="report-note-reason">{reasonLabel(note.reason)}</span>
              {note.details}
            </li>
          ))}
        </ul>
      )}

      <div className="report-decision">
        {confirmingRemove ? (
          <div className="report-confirm" role="group" aria-label={`Remove this ${noun}?`}>
            <p>
              Remove this {noun} for everyone?
              {isComment && !item.comment.isReply && ' Its replies go too.'}
              {!isComment && !isPhoto && ' Its ratings, comments and photos go too.'}
              {' '}This can’t be undone.
            </p>
            <div>
              <button type="button" className="btn-secondary" disabled={isBusy} onClick={() => setConfirmingRemove(false)}>
                Keep it
              </button>
              <button type="button" className="btn-danger" disabled={isBusy} onClick={() => decide('remove')}>
                Remove {noun}
              </button>
            </div>
          </div>
        ) : (
          <>
            <button type="button" className="btn-secondary" disabled={isBusy} onClick={() => decide('dismiss')}>
              Keep it, dismiss reports
            </button>
            <button type="button" className="btn-danger" disabled={isBusy} onClick={() => setConfirmingRemove(true)}>
              Remove {noun}…
            </button>
          </>
        )}
      </div>
    </li>
  )
}

// The report queue: #/moderation (admins only)
function ModerationPage({ user, isAuthReady, onSignIn, run, notify, onContentRemoved }) {
  const [items, setItems] = useState([])
  const [status, setStatus] = useState('loading') // 'loading' | 'ready' | 'error' | 'forbidden'
  const [attempt, setAttempt] = useState(0)
  const isAdmin = Boolean(user?.isAdmin)

  useEffect(() => {
    if (!isAdmin) return
    let cancelled = false
    fetchReports()
      .then((data) => {
        if (cancelled) return
        setItems(data)
        setStatus('ready')
      })
      .catch((error) => !cancelled && setStatus(error.status === 403 ? 'forbidden' : 'error'))
    return () => { cancelled = true }
  }, [isAdmin, attempt])

  function retry() {
    setStatus('loading')
    setAttempt((n) => n + 1)
  }

  async function handleResolve(item, action) {
    let done = false
    await run(async () => {
      await resolveReport(item.targetType, item.targetId, action)
      setItems((current) => current.filter((other) => !(other.targetType === item.targetType && other.targetId === item.targetId)))
      done = true
      if (action === 'remove') {
        notify({ spot: 'Gem removed', comment: 'Comment removed', photo: 'Photo removed' }[item.targetType])
        await onContentRemoved()
      } else {
        notify('Reports dismissed')
      }
    }, 'Sign in to moderate.')
    return done
  }

  if (!isAuthReady) {
    return <main className="account moderation" aria-busy="true" />
  }

  if (!user) {
    return (
      <main className="account moderation">
        <div className="account-signed-out">
          <span className="eyebrow">Moderation</span>
          <h1>Sign in to review reports</h1>
          <p>The report queue is for LocalGems moderators.</p>
          <button type="button" className="btn-primary" onClick={onSignIn}>Sign in</button>
        </div>
      </main>
    )
  }

  if (!isAdmin || status === 'forbidden') {
    return (
      <main className="account moderation">
        <StateMessage
          icon="door"
          title="This room is for moderators"
          actions={<SectionLink section="collection" className="btn-primary">Back to the gems</SectionLink>}
        >
          Your account can’t review reports. Spotted something wrong? Use “Report” on the gem or comment.
        </StateMessage>
      </main>
    )
  }

  return (
    <main className="account moderation">
      <SectionLink section="collection" className="back-link">All gems</SectionLink>

      <header className="moderation-head">
        <span className="eyebrow">Moderation</span>
        <h1>Reports</h1>
        <p>
          What people flagged, most-reported first. Keep it and the reports close;
          remove it and it’s gone for everyone. Reporters stay anonymous.
        </p>
      </header>

      {status === 'loading' && <p className="moderation-loading" role="status">Loading reports…</p>}

      {status === 'error' && (
        <StateMessage
          tone="error"
          icon="tea"
          title="The reports didn’t load"
          actions={<button type="button" className="btn-primary" onClick={retry}>Try again</button>}
        >
          Check your connection and give it another go.
        </StateMessage>
      )}

      {status === 'ready' && items.length === 0 && (
        <StateMessage icon="seal" title="Nothing to review">
          No open reports. The collection is in good shape.
        </StateMessage>
      )}

      {status === 'ready' && items.length > 0 && (
        <>
          <p className="moderation-summary" role="status">
            {items.length} {items.length === 1 ? 'item needs' : 'items need'} a decision
            <button type="button" className="text-btn" onClick={retry}>Refresh</button>
          </p>
          <ol className="report-queue">
            {items.map((item) => (
              <ReportItem key={`${item.targetType}:${item.targetId}`} item={item} onResolve={handleResolve} />
            ))}
          </ol>
        </>
      )}
    </main>
  )
}

export default ModerationPage
