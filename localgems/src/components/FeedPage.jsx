import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import SectionLink from '../routes/SectionLink'
import Avatar from './Avatar'
import GemImage from './GemImage'
import StarRating from './StarRating'
import StateMessage from './StateMessage'
import { fetchFeed, setPostLike, fetchComments, postComment } from '../data/api'
import { sizedImage } from '../data/images'
import { gemPath, hashHref, profilePath } from '../routes/paths'
import { timeAgo, fullDate } from '../data/time'

const CAPTION_CLAMP = 140 // longer captions fold behind "more"
const DOUBLE_TAP_MS = 320
const COMMENT_MAX = 500

// ------------------------------------------------------------------ icons

function Glyph({ children, filled = false, size = 24 }) {
  return (
    <svg
      viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"
      fill={filled ? 'currentColor' : 'none'} stroke="currentColor"
      strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

const HEART = 'M12 20.3s-7.6-4.6-8.9-9.6C2.2 7.2 4.5 4.2 7.6 4.2c1.9 0 3.4 1 4.4 2.6 1-1.6 2.5-2.6 4.4-2.6 3.1 0 5.4 3 4.5 6.5-1.3 5-8.9 9.6-8.9 9.6Z'
const HeartIcon = ({ filled }) => <Glyph filled={filled}><path d={HEART} /></Glyph>
const CommentIcon = () => <Glyph><path d="M20.2 11.6a8 8 0 0 1-11.7 7.1L4 19.8l1.2-4.2a8 8 0 1 1 15-4Z" /></Glyph>
const ShareIcon = () => <Glyph><path d="M21 3.5 10.4 13.6M21 3.5l-6.6 17-4-6.9-6.9-4z" /></Glyph>
const SaveIcon = ({ filled }) => <Glyph filled={filled}><path d="M18.5 20.5 12 15.2l-6.5 5.3V4.8c0-.7.6-1.3 1.3-1.3h10.4c.7 0 1.3.6 1.3 1.3Z" /></Glyph>

// ---------------------------------------------------------------- pieces

function displayName(person) {
  return person ? person.displayName || person.username : 'LocalGems'
}

// The row of round faces at the top: whoever posted most recently.
function PeopleStrip({ posts, user, onAddGem }) {
  const seen = new Set()
  const people = []
  for (const post of posts) {
    if (!post.author || seen.has(post.author.id)) continue
    seen.add(post.author.id)
    people.push({ person: post.author, latest: post.createdAt })
    if (people.length === 14) break
  }
  if (people.length === 0 && !user) return null

  return (
    <nav className="feed-people" aria-label="Recently shared by">
      <ul>
        {user && (
          <li>
            <button type="button" className="feed-person is-add" onClick={onAddGem}>
              <span className="feed-person-ring">
                <Avatar person={user} size={58} />
                <span className="feed-person-plus" aria-hidden="true">+</span>
              </span>
              <span className="feed-person-name">Share a gem</span>
            </button>
          </li>
        )}
        {people.map(({ person, latest }) => (
          <li key={person.id}>
            <Link className="feed-person" to={profilePath(person.username)} title={`Last shared ${timeAgo(latest)} ago`}>
              <span className="feed-person-ring">
                <Avatar person={person} size={58} />
              </span>
              <span className="feed-person-name">{person.username}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function Caption({ author, text }) {
  const [isOpen, setIsOpen] = useState(false)
  if (!text) return null
  const isLong = text.length > CAPTION_CLAMP
  const shown = isLong && !isOpen ? `${text.slice(0, CAPTION_CLAMP).trimEnd()}…` : text

  return (
    <p className="feed-caption">
      {author ? (
        <Link className="feed-caption-name" to={profilePath(author.username)}>{author.username}</Link>
      ) : (
        <span className="feed-caption-name">localgems</span>
      )}{' '}
      {shown}
      {isLong && !isOpen && (
        <button type="button" className="feed-more" onClick={() => setIsOpen(true)}>more</button>
      )}
    </p>
  )
}

// One comment line: name, words, when.
function FeedComment({ comment, isReply = false }) {
  return (
    <li className={`feed-comment${isReply ? ' is-reply' : ''}`}>
      <p>
        <Link className="feed-caption-name" to={profilePath(comment.author.username)}>{comment.author.username}</Link>{' '}
        {comment.text}
      </p>
      {comment.createdAt && (
        <time dateTime={comment.createdAt} title={fullDate(comment.createdAt)}>{timeAgo(comment.createdAt)}</time>
      )}
    </li>
  )
}

// Under a post: the latest comments, the whole conversation on demand, and a
// box to add yours without leaving the feed. Comments belong to the gem, so
// every post about the same gem shares them.
function FeedComments({ post, spot, user, inputRef, requireAuth, run, onCommentAdded }) {
  const [threads, setThreads] = useState(null) // null = folded; an array once the full list is open
  const [isOpening, setIsOpening] = useState(false)
  const [openFailed, setOpenFailed] = useState(false)
  const [added, setAdded] = useState([]) // your comments from this visit, while folded
  const [text, setText] = useState('')
  const [isSending, setIsSending] = useState(false)

  const total = spot.commentCount ?? 0
  const preview = post.recentComments ?? []
  const hidden = total - preview.length - added.length

  async function openAll() {
    setIsOpening(true)
    setOpenFailed(false)
    try {
      const { comments } = await fetchComments(spot.id)
      setThreads([...comments].reverse()) // oldest first, so the newest sit by the comment box
      setAdded([])
    } catch {
      setOpenFailed(true)
    } finally {
      setIsOpening(false)
    }
  }

  function send(words) {
    return run(async () => {
      setIsSending(true)
      try {
        const comment = await postComment(spot.id, words)
        setText('')
        if (threads) setThreads((current) => [...current, comment])
        else setAdded((current) => [...current, comment])
        onCommentAdded(spot.id)
      } finally {
        setIsSending(false)
      }
    }, 'Sign in to comment.')
  }

  function handleSubmit(event) {
    event.preventDefault()
    const words = text.trim()
    if (!words || isSending) return
    requireAuth(() => send(words), 'Sign in to comment.')
  }

  return (
    <div className="feed-comments">
      {threads ? (
        threads.length > 0 && (
          <ul className="feed-comment-list is-full">
            {threads.map((thread) => (
              <li key={thread.id}>
                <ul className="feed-thread">
                  {thread.author && <FeedComment comment={thread} />}
                  {(thread.replies ?? []).filter((reply) => reply.author).map((reply) => (
                    <FeedComment key={reply.id} comment={reply} isReply />
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )
      ) : (
        <>
          {hidden > 0 && (
            <button type="button" className="feed-view-all" onClick={openAll} disabled={isOpening}>
              {isOpening ? 'Loading comments…' : total === 1 ? 'View 1 comment' : `View all ${total} comments`}
            </button>
          )}
          {openFailed && <p className="feed-comment-error" role="alert">Couldn&rsquo;t load the comments. Try again.</p>}
          {(preview.length > 0 || added.length > 0) && (
            <ul className="feed-comment-list">
              {preview.map((comment) => <FeedComment key={comment.id} comment={comment} />)}
              {added.map((comment) => <FeedComment key={comment.id} comment={comment} />)}
            </ul>
          )}
        </>
      )}

      <form className="feed-comment-form" onSubmit={handleSubmit}>
        {user && <Avatar person={user} size={28} />}
        <label className="visually-hidden" htmlFor={`comment-${post.id}`}>Add a comment on {spot.name}</label>
        <input
          ref={inputRef}
          id={`comment-${post.id}`}
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value.slice(0, COMMENT_MAX))}
          placeholder="Add a comment…"
          autoComplete="off"
          enterKeyHint="send"
          readOnly={isSending}
        />
        <button type="submit" className="feed-comment-post" disabled={!text.trim() || isSending}>
          {isSending ? 'Posting…' : 'Post'}
        </button>
      </form>
    </div>
  )
}

function FeedPost({ post, spot, isFavourite, onLike, onToggleFavourite, onShare, index, commentProps }) {
  const [burst, setBurst] = useState(0) // bumps to replay the heart on double tap
  const lastTap = useRef(0)
  const commentInput = useRef(null)
  const href = gemPath(spot.id)

  function handleTap(event) {
    if (event.button !== undefined && event.button !== 0) return
    const now = event.timeStamp
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0
      setBurst((count) => count + 1)
      if (!post.liked) onLike(post, true) // a double tap only ever likes, never unlikes
    } else {
      lastTap.current = now
    }
  }

  const likes = post.likeCount
  return (
    <article className="feed-post" style={{ '--i': Math.min(index, 6) }} aria-labelledby={`post-${post.id}`}>
      <header className="feed-post-head">
        {post.author ? (
          <Link to={profilePath(post.author.username)} className="feed-post-avatar" tabIndex={-1} aria-hidden="true">
            <Avatar person={post.author} size={38} />
          </Link>
        ) : (
          <span className="feed-post-avatar is-house" aria-hidden="true">{spot.emoji || '◆'}</span>
        )}
        <div className="feed-post-who">
          <p id={`post-${post.id}`}>
            {post.author ? (
              <Link className="feed-post-name" to={profilePath(post.author.username)}>{displayName(post.author)}</Link>
            ) : (
              <span className="feed-post-name">LocalGems</span>
            )}
            <span className="feed-post-action">
              {post.kind === 'gem' ? ' shared a gem' : ' added a photo'}
            </span>
          </p>
          <Link className="feed-post-place" to={href}>
            {spot.name}
            {spot.neighbourhood && <span> · {spot.neighbourhood}</span>}
          </Link>
        </div>
        <time className="feed-post-time" dateTime={post.createdAt} title={fullDate(post.createdAt)}>
          {timeAgo(post.createdAt)}
        </time>
      </header>

      <div
        className="feed-post-media"
        onPointerUp={handleTap}
        role="presentation"
      >
        <GemImage
          src={post.imageUrl ? sizedImage(post.imageUrl, 1080, 1350) : null}
          alt={post.caption || `${spot.name}${spot.neighbourhood ? `, ${spot.neighbourhood}` : ''}`}
          loading={index < 2 ? 'eager' : 'lazy'}
          fallback={<span className="feed-post-emoji" aria-hidden="true">{spot.emoji || '◆'}</span>}
        />
        {post.kind === 'gem' && <span className="feed-post-ribbon">New gem</span>}
        {burst > 0 && (
          <span key={burst} className="feed-post-burst" aria-hidden="true">
            <Glyph filled size={96}><path d={HEART} /></Glyph>
          </span>
        )}
      </div>

      <div className="feed-post-body">
        <div className="feed-actions">
          <button
            type="button"
            className={`feed-action is-like${post.liked ? ' is-on' : ''}`}
            onClick={() => onLike(post, !post.liked)}
            aria-pressed={post.liked}
            aria-label={post.liked ? 'Unlike' : 'Like'}
          >
            <HeartIcon filled={post.liked} />
          </button>
          <button type="button" className="feed-action" onClick={() => commentInput.current?.focus()} aria-label={`Comment on ${spot.name}`}>
            <CommentIcon />
          </button>
          <button type="button" className="feed-action" onClick={() => onShare(spot)} aria-label={`Share ${spot.name}`}>
            <ShareIcon />
          </button>
          <button
            type="button"
            className={`feed-action is-save${isFavourite ? ' is-on' : ''}`}
            onClick={() => onToggleFavourite(spot.id)}
            aria-pressed={isFavourite}
            aria-label={isFavourite ? `Remove ${spot.name} from favourites` : `Save ${spot.name} to favourites`}
          >
            <SaveIcon filled={isFavourite} />
          </button>
        </div>

        <p className="feed-likes" aria-live="polite">
          {likes === 0 ? 'Be the first to like this' : `${likes.toLocaleString()} ${likes === 1 ? 'like' : 'likes'}`}
        </p>

        <Caption author={post.author} text={post.caption} />

        {post.kind === 'gem' && (spot.rating || spot.vibe) && (
          <div className="feed-gem-meta">
            {spot.rating ? <StarRating rating={spot.rating} count={spot.ratingCount} /> : null}
            {spot.vibe && <span className={`vibe-tag vibe-${spot.vibe}`}>{spot.vibe}</span>}
          </div>
        )}

        <FeedComments post={post} spot={spot} inputRef={commentInput} {...commentProps} />
      </div>
    </article>
  )
}

function FeedSkeleton() {
  return (
    <div className="feed-list" aria-busy="true">
      <span className="visually-hidden" role="status">Loading the feed…</span>
      {[0, 1].map((key) => (
        <div key={key} className="feed-post is-skeleton" aria-hidden="true">
          <div className="feed-post-head">
            <span className="skeleton feed-skeleton-avatar" />
            <div className="feed-post-who">
              <span className="skeleton skeleton-line" style={{ width: '42%' }} />
              <span className="skeleton skeleton-line is-small" style={{ width: '28%' }} />
            </div>
          </div>
          <div className="feed-post-media skeleton" />
          <div className="feed-post-body">
            <span className="skeleton skeleton-line" style={{ width: '30%' }} />
            <span className="skeleton skeleton-line" />
            <span className="skeleton skeleton-line" style={{ width: '70%' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

// ------------------------------------------------------------------ page

// Everything people share, newest first, as a scrolling column of posts.
// `spots` (the app's copy of every gem) keeps saves and counts in step with
// the rest of the site; the post's own copy covers gems not loaded yet.
function FeedPage({ user, spots, requireAuth, run, notify, onToggleFavourite, onAddGem, onCommentAdded }) {
  const [posts, setPosts] = useState([])
  const [cursor, setCursor] = useState(null)
  const [status, setStatus] = useState('loading') // loading | ready | error
  const [moreFailed, setMoreFailed] = useState(false)
  const sentinel = useRef(null)
  // the paging bookkeeping the scroll observer reads; kept in refs so it is always current
  const paging = useRef({ cursor: null, busy: false, failed: false, nearEnd: false })

  // A page from the server: the first one replaces the list, later ones extend it.
  const applyPage = useCallback((page, isFirst) => {
    paging.current.cursor = page.nextCursor
    setPosts((current) => {
      if (isFirst) return page.posts
      const have = new Set(current.map((p) => p.id))
      return [...current, ...page.posts.filter((p) => !have.has(p.id))]
    })
    setCursor(page.nextCursor)
  }, [])

  const load = useCallback(async (before) => {
    applyPage(await fetchFeed(before), !before)
  }, [applyPage])

  // Next page, while the bottom of the list is in view; a short page keeps going.
  const loadMore = useCallback(async function loadNext() {
    const state = paging.current
    if (state.busy || state.failed || !state.nearEnd || !state.cursor) return
    state.busy = true
    try {
      await load(state.cursor)
    } catch {
      state.failed = true
      setMoreFailed(true)
      return
    } finally {
      state.busy = false
    }
    loadNext()
  }, [load])

  // likes and "liked by you" depend on who is signed in, so read again when that changes
  useEffect(() => {
    let isCurrent = true
    fetchFeed(null)
      .then((page) => {
        if (!isCurrent) return
        applyPage(page, true)
        setStatus('ready')
      })
      .catch(() => { if (isCurrent) setStatus('error') })
    return () => { isCurrent = false }
  }, [applyPage, user?.id])

  function retryFirst() {
    setStatus('loading')
    load(null).then(() => setStatus('ready')).catch(() => setStatus('error'))
  }

  function retryMore() {
    paging.current.failed = false
    setMoreFailed(false)
    loadMore()
  }

  useEffect(() => {
    const node = sentinel.current
    if (!node) return undefined
    const observer = new IntersectionObserver(([entry]) => {
      paging.current.nearEnd = entry.isIntersecting
      if (entry.isIntersecting) loadMore()
    }, { rootMargin: '900px 0px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [status, loadMore])

  const spotsById = new Map(spots.map((spot) => [spot.id, spot]))

  function updatePost(id, changes) {
    setPosts((current) => current.map((post) => (post.id === id ? { ...post, ...changes } : post)))
  }

  // a new comment counts on every post about that gem, and on the rest of the site
  function handleCommentAdded(spotId) {
    setPosts((current) => current.map((post) => (
      post.spot.id === spotId
        ? { ...post, spot: { ...post.spot, commentCount: (post.spot.commentCount ?? 0) + 1 } }
        : post
    )))
    onCommentAdded?.(spotId)
  }

  const commentProps = { user, requireAuth, run, onCommentAdded: handleCommentAdded }

  function handleLike(post, liked) {
    requireAuth(() => run(async () => {
      const before = { liked: post.liked, likeCount: post.likeCount }
      updatePost(post.id, { liked, likeCount: Math.max(0, post.likeCount + (liked ? 1 : -1)) })
      try {
        updatePost(post.id, await setPostLike(post.kind === 'gem' ? 'spot' : 'photo', post.id, liked))
      } catch (error) {
        updatePost(post.id, before)
        throw error
      }
    }, 'Sign in to like posts.'), 'Sign in to like posts.')
  }

  async function handleShare(spot) {
    const url = `${window.location.origin}${window.location.pathname}${hashHref(gemPath(spot.id))}`
    try {
      if (navigator.share) {
        await navigator.share({ title: spot.name, text: `${spot.name} on LocalGems`, url })
      } else {
        await navigator.clipboard.writeText(url)
        notify('Link copied')
      }
    } catch (error) {
      if (error?.name !== 'AbortError') notify('Couldn’t share that link')
    }
  }

  return (
    <main className="feed-page">
      <header className="feed-head">
        <span className="eyebrow">The feed</span>
        <h1>Fresh from the city</h1>
        <p>New gems and new photos, the moment they&rsquo;re shared.</p>
      </header>

      {status === 'loading' ? (
        <FeedSkeleton />
      ) : status === 'error' ? (
        <StateMessage
          tone="error"
          title="The feed didn’t load"
          actions={<button type="button" className="btn-secondary" onClick={retryFirst}>Try again</button>}
        >
          Check your connection and try again.
        </StateMessage>
      ) : posts.length === 0 ? (
        <StateMessage
          title="Nothing shared yet"
          actions={<button type="button" className="btn-primary" onClick={onAddGem}>Share the first gem</button>}
        >
          New gems and photos show up here as soon as people share them.
        </StateMessage>
      ) : (
        <>
          <PeopleStrip posts={posts} user={user} onAddGem={onAddGem} />

          <div className="feed-list">
            {posts.map((post, index) => {
              const spot = { ...post.spot, ...spotsById.get(post.spot.id) }
              return (
                <FeedPost
                  key={post.id}
                  post={post}
                  spot={spot}
                  isFavourite={Boolean(spot.isFavourite)}
                  index={index}
                  onLike={handleLike}
                  onToggleFavourite={onToggleFavourite}
                  onShare={handleShare}
                  commentProps={commentProps}
                />
              )
            })}
          </div>

          <div ref={sentinel} className="feed-end">
            {cursor ? (
              moreFailed ? (
                <button type="button" className="btn-secondary" onClick={retryMore}>
                  Couldn&rsquo;t load more. Try again
                </button>
              ) : (
                <span className="feed-loading" role="status">Loading more…</span>
              )
            ) : (
              <p className="feed-caught-up">
                <span className="feed-caught-up-mark" aria-hidden="true">◆</span>
                You&rsquo;re all caught up
                <SectionLink section="collection">Browse the whole collection</SectionLink>
              </p>
            )}
          </div>
        </>
      )}
    </main>
  )
}

export default FeedPage
