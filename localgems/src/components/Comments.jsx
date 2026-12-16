import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import Avatar from './Avatar'
import StateMessage from './StateMessage'
import { CommentsSkeleton } from './Skeletons'
import { fetchComments, postComment, toggleCommentLike, deleteComment, editComment } from '../data/api'
import { timeAgo, fullDate } from '../data/time'
import { profilePath } from '../routes/paths'

const MAX = 500

// Where you write a comment or a reply. Visitors get the sign-in window first.
function Composer({ user, placeholder, initialText = '', autoFocus = false, onSubmit, onCancel, requireAuth, compact = false, submitLabel, busyLabel = 'Posting…' }) {
  const [text, setText] = useState(initialText)
  const [isPosting, setIsPosting] = useState(false)
  const field = useRef(null)

  useEffect(() => {
    if (!autoFocus || !field.current) return
    field.current.focus()
    const end = field.current.value.length
    field.current.setSelectionRange(end, end)
  }, [autoFocus])

  if (!user) {
    return (
      <button
        type="button"
        className={`composer-signin${compact ? ' is-compact' : ''}`}
        onClick={() => requireAuth(() => {}, 'Sign in to join the conversation.')}
      >
        <span className="avatar composer-ghost" aria-hidden="true">?</span>
        <span>{placeholder}</span>
        <span className="composer-signin-cta">Sign in to comment</span>
      </button>
    )
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const trimmed = text.trim()
    if (!trimmed || isPosting) return
    setIsPosting(true)
    const ok = await onSubmit(trimmed)
    setIsPosting(false)
    if (ok) setText('')
  }

  function handleKeyDown(event) {
    // Ctrl/Cmd + Enter posts, like most comment boxes
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) handleSubmit(event)
    if (event.key === 'Escape' && onCancel) onCancel()
  }

  const remaining = MAX - text.length

  return (
    <form className={`composer${compact ? ' is-compact' : ''}`} onSubmit={handleSubmit}>
      <Avatar person={user} size={compact ? 30 : 38} />
      <div className="composer-body">
        <textarea
          ref={field}
          value={text}
          onChange={(event) => setText(event.target.value.slice(0, MAX))}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          rows={compact ? 1 : 2}
          aria-label={placeholder}
        />
        <div className="composer-actions">
          <span className={`composer-count${remaining < 40 ? ' is-low' : ''}`}>
            {remaining < 100 ? remaining : ''}
          </span>
          {onCancel && (
            <button type="button" className="text-btn" onClick={onCancel}>Cancel</button>
          )}
          <button type="submit" className="btn-primary composer-post" disabled={!text.trim() || isPosting}>
            {isPosting ? busyLabel : submitLabel ?? (compact ? 'Reply' : 'Post')}
          </button>
        </div>
      </div>
    </form>
  )
}

// One comment: who, when, what, and its actions.
function CommentItem({ comment, isReply, user, onLike, onReply, onDelete, onReport, onEdit }) {
  const [confirming, setConfirming] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const name = comment.author ? (comment.author.displayName || comment.author.username) : 'Former member'

  return (
    <div className={`comment${isReply ? ' is-reply' : ''}`}>
      <Avatar person={comment.author} size={isReply ? 30 : 38} />
      <div className="comment-body">
        <div className="comment-head">
          {comment.author ? (
            <Link className="person-link comment-person" to={profilePath(comment.author.username)}>
              <strong>{name}</strong>
              <span className="comment-handle">@{comment.author.username}</span>
            </Link>
          ) : (
            <strong>{name}</strong>
          )}
          <span className="comment-dot" aria-hidden="true">·</span>
          <time dateTime={comment.createdAt} title={fullDate(comment.createdAt)}>{timeAgo(comment.createdAt)}</time>
          {comment.editedAt && (
            <span className="comment-edited" title={`Edited ${fullDate(comment.editedAt)}`}>edited</span>
          )}
        </div>

        {isEditing ? (
          <Composer
            user={user}
            placeholder="Edit your comment"
            initialText={comment.text}
            autoFocus
            compact
            submitLabel="Save"
            busyLabel="Saving…"
            onSubmit={async (text) => {
              const ok = await onEdit(comment, text)
              if (ok) setIsEditing(false)
              return ok
            }}
            onCancel={() => setIsEditing(false)}
          />
        ) : (
          <p className="comment-text">{comment.text}</p>
        )}

        {!isEditing && (
          <div className="comment-actions">
            <button
              type="button"
              className={`comment-like${comment.likedByMe ? ' is-liked' : ''}`}
              onClick={() => onLike(comment)}
              aria-pressed={comment.likedByMe}
              aria-label={comment.likedByMe ? 'Unlike' : 'Like'}
            >
              <span aria-hidden="true">{comment.likedByMe ? '♥' : '♡'}</span>
              {comment.likeCount > 0 && <span>{comment.likeCount}</span>}
            </button>
            <button type="button" className="comment-action" onClick={() => onReply(comment)}>
              Reply
            </button>
            {comment.canEdit && (
              <button type="button" className="comment-action" onClick={() => setIsEditing(true)}>
                Edit
              </button>
            )}
            {comment.canDelete && (confirming ? (
              <span className="comment-confirm">
                Delete{!isReply && ' this and its replies'}?
                <button type="button" className="comment-action is-danger" onClick={() => onDelete(comment)}>Yes</button>
                <button type="button" className="comment-action" onClick={() => setConfirming(false)}>No</button>
              </span>
            ) : (
              <button type="button" className="comment-action" onClick={() => setConfirming(true)}>
                Delete
              </button>
            ))}
            {!comment.isOwn && (
              <button
                type="button"
                className="comment-action is-quiet"
                onClick={() => onReport({ type: 'comment', id: comment.id, label: `“${comment.text}”, by ${name}` })}
              >
                Report
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// The conversation under a gem: #/gem/<id>
function Comments({ spotId, user, requireAuth, run, notify, onCountChange, onReport }) {
  const [threads, setThreads] = useState([])
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState('loading')
  const [replyTo, setReplyTo] = useState(null) // { threadId, mention }
  const [attempt, setAttempt] = useState(0) // bumped by "Try again"

  function retry() {
    setStatus('loading')
    setAttempt((n) => n + 1)
  }

  // reload when the gem or the viewer changes (likes and delete rights depend on who's looking)
  useEffect(() => {
    let cancelled = false
    fetchComments(spotId)
      .then((data) => {
        if (cancelled) return
        setThreads(data.comments)
        setTotal(data.total)
        setStatus('ready')
      })
      .catch(() => !cancelled && setStatus('error'))
    return () => { cancelled = true }
  }, [spotId, user?.id, attempt])

  function updateTotal(next) {
    setTotal(next)
    onCountChange(next)
  }

  function updateComment(id, changes) {
    setThreads((current) => current.map((thread) => (
      thread.id === id
        ? { ...thread, ...changes }
        : { ...thread, replies: thread.replies.map((reply) => (reply.id === id ? { ...reply, ...changes } : reply)) }
    )))
  }

  async function handlePost(text) {
    let ok = false
    await run(async () => {
      const created = await postComment(spotId, text)
      setThreads((current) => [created, ...current])
      updateTotal(total + 1)
      ok = true
    }, 'Sign in to join the conversation.')
    return ok
  }

  async function handleReply(threadId, text) {
    let ok = false
    await run(async () => {
      const created = await postComment(spotId, text, threadId)
      setThreads((current) => current.map((thread) => (
        thread.id === threadId ? { ...thread, replies: [...thread.replies, created] } : thread
      )))
      updateTotal(total + 1)
      setReplyTo(null)
      ok = true
    }, 'Sign in to reply.')
    return ok
  }

  async function handleEdit(comment, text) {
    let ok = false
    await run(async () => {
      const updated = await editComment(comment.id, text)
      updateComment(comment.id, { text: updated.text, editedAt: updated.editedAt })
      ok = true
    }, 'Sign in to edit your comment.')
    return ok
  }

  function handleLike(comment) {
    requireAuth(() => run(async () => {
      const result = await toggleCommentLike(comment.id)
      updateComment(comment.id, result)
    }, 'Sign in to like comments.'), 'Sign in to like comments.')
  }

  function handleStartReply(comment) {
    const threadId = comment.parentId ?? comment.id
    const mention = comment.author ? `@${comment.author.username} ` : ''
    requireAuth(() => setReplyTo({ threadId, mention, key: Date.now() }), 'Sign in to reply.')
  }

  function handleDelete(comment) {
    run(async () => {
      const { deleted } = await deleteComment(comment.id)
      if (comment.parentId) {
        setThreads((current) => current.map((thread) => (
          thread.id === comment.parentId
            ? { ...thread, replies: thread.replies.filter((reply) => reply.id !== comment.id) }
            : thread
        )))
      } else {
        setThreads((current) => current.filter((thread) => thread.id !== comment.id))
        if (replyTo?.threadId === comment.id) setReplyTo(null)
      }
      updateTotal(Math.max(0, total - deleted))
      notify('Comment deleted')
    }, 'Sign in to manage your comments.')
  }

  return (
    <section className="comments" aria-labelledby="comments-title">
      <header className="comments-head">
        <h2 id="comments-title">Conversation</h2>
        <span className="comments-total">{total} {total === 1 ? 'comment' : 'comments'}</span>
      </header>

      <Composer
        user={user}
        placeholder="Share a tip, a memory, what you ordered…"
        onSubmit={handlePost}
        requireAuth={requireAuth}
      />

      {status === 'loading' && <CommentsSkeleton />}
      {status === 'error' && (
        <StateMessage
          compact
          tone="error"
          icon="tea"
          title="The conversation didn’t load"
          actions={<button type="button" className="btn-secondary" onClick={retry}>Try again</button>}
        >
          Check your connection and give it another go.
        </StateMessage>
      )}
      {status === 'ready' && threads.length === 0 && (
        <StateMessage compact icon="cloche" title="No comments yet">
          Been here? Share a tip, a memory or what you ordered.
        </StateMessage>
      )}

      <ol className="comment-list">
        {threads.map((thread) => (
          <li key={thread.id} className="comment-thread">
            <CommentItem comment={thread} onLike={handleLike} onReply={handleStartReply} onDelete={handleDelete} onReport={onReport} onEdit={handleEdit} user={user} />

            {(thread.replies.length > 0 || replyTo?.threadId === thread.id) && (
              <ol className="comment-replies">
                {thread.replies.map((reply) => (
                  <li key={reply.id}>
                    <CommentItem comment={reply} isReply onLike={handleLike} onReply={handleStartReply} onDelete={handleDelete} onReport={onReport} onEdit={handleEdit} user={user} />
                  </li>
                ))}
                {replyTo?.threadId === thread.id && user && (
                  <li>
                    <Composer
                      key={replyTo.key}
                      user={user}
                      compact
                      autoFocus
                      initialText={replyTo.mention}
                      placeholder="Write a reply…"
                      onSubmit={(text) => handleReply(thread.id, text)}
                      onCancel={() => setReplyTo(null)}
                      requireAuth={requireAuth}
                    />
                  </li>
                )}
              </ol>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

export default Comments
