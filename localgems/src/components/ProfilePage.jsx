import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import SectionLink from '../routes/SectionLink'
import Avatar from './Avatar'
import SpotCard from './SpotCard'
import StateMessage from './StateMessage'
import { AccountSkeleton, SpotCardSkeleton } from './Skeletons'
import { fetchProfile } from '../data/api'
import { gemPath } from '../routes/paths'
import { timeAgo, fullDate } from '../data/time'

function memberSince(date) {
  return new Date(date).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}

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

// Someone's public page: #/u/<username>
// Their gems come from the collection the app already has, so favourites and
// ratings on the cards stay live; the rest comes from /api/users/<username>.
function ProfilePage({ username, currentUser, spots, spotsStatus, cardHandlers }) {
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('loading') // 'loading' | 'ready' | 'missing' | 'error'
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetchProfile(username)
      .then((body) => {
        if (cancelled) return
        setData(body)
        setStatus('ready')
      })
      .catch((error) => !cancelled && setStatus(error.status === 404 ? 'missing' : 'error'))
    return () => { cancelled = true }
  // a profile edit on the account page changes what this page shows
  }, [username, attempt, currentUser?.displayName, currentUser?.bio, currentUser?.avatar, currentUser?.location])

  if (status === 'loading') {
    return <main className="account profile"><AccountSkeleton /></main>
  }

  if (status === 'missing' || status === 'error') {
    return (
      <main className="account profile">
        <BackLink />
        {status === 'missing' ? (
          <StateMessage
            icon="door"
            title={`No one goes by @${username}`}
            actions={<SectionLink section="collection" className="btn-primary">Browse the gems</SectionLink>}
          >
            They may have changed their username or closed their account, or the link is mistyped.
          </StateMessage>
        ) : (
          <StateMessage
            tone="error"
            icon="tea"
            title="This profile didn’t load"
            actions={(
              <button type="button" className="btn-primary" onClick={() => { setStatus('loading'); setAttempt((n) => n + 1) }}>
                Try again
              </button>
            )}
          >
            Check your connection and give it another go.
          </StateMessage>
        )}
      </main>
    )
  }

  const { profile, stats, recentComments } = data
  const name = profile.displayName || profile.username
  const firstName = name.split(' ')[0]
  const isMe = currentUser?.id === profile.id
  const shared = spots
    .filter((spot) => spot.author?.id === profile.id)
    .sort((a, b) => String(b.createdAt ?? b.id).localeCompare(String(a.createdAt ?? a.id)))

  return (
    <main className="account profile">
      <BackLink />

      <header className="account-hero">
        <Avatar person={profile} size={128} className="avatar-xl" />
        <div className="account-hero-text">
          <span className="eyebrow">
            Member since {memberSince(profile.createdAt)}
            {profile.isModerator && <> · Moderator</>}
          </span>
          <h1>{name}</h1>
          <p className="account-handle">
            @{profile.username}
            {profile.location && <span> · {profile.location}</span>}
          </p>
          {profile.bio && <p className="account-bio">{profile.bio}</p>}
          {isMe && (
            <p className="profile-own">
              This is how others see you. <Link to="/account">Edit your profile</Link>
            </p>
          )}
        </div>
        <dl className="account-stats">
          <div>
            <dt>Gems shared</dt>
            <dd>{stats.gems}</dd>
          </div>
          <div>
            <dt>Ratings</dt>
            <dd>{stats.ratings}</dd>
          </div>
          <div>
            <dt>Comments</dt>
            <dd>{stats.comments}</dd>
          </div>
        </dl>
      </header>

      <section className="account-panel is-full">
        <header className="account-panel-head">
          <span className="eyebrow">Finds</span>
          <h2>{isMe ? 'Gems you’ve shared' : `Gems ${firstName} has shared`}</h2>
        </header>
        {spotsStatus === 'loading' ? (
          <div className="account-spot-grid" aria-busy="true">
            <SpotCardSkeleton />
            <SpotCardSkeleton />
          </div>
        ) : shared.length === 0 ? (
          <StateMessage compact icon="gem" title="No gems shared yet">
            {isMe ? 'Know a place the guidebooks missed? Share it with the city.' : `${firstName} hasn’t shared a place yet.`}
          </StateMessage>
        ) : (
          <div className="account-spot-grid">
            {shared.map((spot) => (
              <SpotCard key={spot.id} spot={spot} isFavourite={spot.isFavourite} {...cardHandlers} />
            ))}
          </div>
        )}
      </section>

      <section className="account-panel is-full">
        <header className="account-panel-head">
          <span className="eyebrow">In conversation</span>
          <h2>Recent comments</h2>
        </header>
        {recentComments.length === 0 ? (
          <StateMessage compact icon="cloche" title="No comments yet">
            {isMe ? 'Your tips and stories on other gems will show here.' : `${firstName} hasn’t joined a conversation yet.`}
          </StateMessage>
        ) : (
          <ol className="profile-comments">
            {recentComments.map((comment) => (
              <li key={comment.id}>
                <blockquote>{comment.text}</blockquote>
                <p className="profile-comment-meta">
                  {comment.isReply ? 'Replied on ' : 'On '}
                  <Link to={gemPath(comment.spot.id)}>
                    <span aria-hidden="true">{comment.spot.emoji}</span> {comment.spot.name}
                  </Link>
                  <span aria-hidden="true"> · </span>
                  <time dateTime={comment.createdAt} title={fullDate(comment.createdAt)}>{timeAgo(comment.createdAt)}</time>
                  {comment.editedAt && <span className="comment-edited">edited</span>}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  )
}

export default ProfilePage
