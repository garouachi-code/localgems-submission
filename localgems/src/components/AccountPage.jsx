import { useRef, useState } from 'react'
import SectionLink from '../routes/SectionLink'
import Avatar from './Avatar'
import SpotCard from './SpotCard'
import StateMessage from './StateMessage'
import { AccountSkeleton, SpotCardSkeleton } from './Skeletons'
import { fileToAvatar } from '../data/avatar'
import { changeEmail, changePassword, deleteAccount, logoutEverywhere, updateProfile } from '../data/api'

const BIO_MAX = 160

function memberSince(date) {
  if (!date) return ''
  return new Date(date).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}

// Small inline status under each form: an error, or a quiet confirmation.
function FormStatus({ status }) {
  if (!status) return null
  return (
    <p className={status.type === 'error' ? 'form-error' : 'form-success'} role={status.type === 'error' ? 'alert' : 'status'}>
      {status.message}
    </p>
  )
}

function Panel({ eyebrow, title, children, className = '' }) {
  return (
    <section className={`account-panel ${className}`}>
      <header className="account-panel-head">
        <span className="eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
      </header>
      {children}
    </section>
  )
}

// ------------------------------------------------------------------ profile

function ProfilePanel({ user, onUserChange }) {
  const initial = {
    displayName: user.displayName ?? '',
    username: user.username ?? '',
    location: user.location ?? '',
    bio: user.bio ?? '',
  }
  const [form, setForm] = useState(initial)
  const [avatar, setAvatar] = useState(user.avatar ?? null)
  const [status, setStatus] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const fileInput = useRef(null)

  const avatarChanged = avatar !== (user.avatar ?? null)
  const changedFields = Object.keys(initial).filter((key) => form[key].trim() !== initial[key])
  const isDirty = avatarChanged || changedFields.length > 0

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setStatus(null)
  }

  async function handleFile(event) {
    const file = event.target.files?.[0]
    event.target.value = '' // lets the same file be picked again
    if (!file) return
    try {
      setAvatar(await fileToAvatar(file))
      setStatus(null)
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!isDirty) return
    const changes = Object.fromEntries(changedFields.map((key) => [key, form[key].trim()]))
    if (avatarChanged) changes.avatar = avatar

    setIsSaving(true)
    try {
      const updated = await updateProfile(changes)
      await onUserChange(updated)
      setForm({
        displayName: updated.displayName,
        username: updated.username,
        location: updated.location,
        bio: updated.bio,
      })
      setStatus({ type: 'success', message: 'Profile saved.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setIsSaving(false)
    }
  }

  const preview = { ...user, displayName: form.displayName || user.displayName, avatar }

  return (
    <Panel eyebrow="Your profile" title="How others see you">
      <form className="account-form" onSubmit={handleSubmit}>
        <div className="photo-field">
          <Avatar person={preview} size={96} className="avatar-xl" />
          <div className="photo-field-actions">
            <span className="photo-field-label">Profile photo</span>
            <div className="photo-field-buttons">
              <button type="button" className="btn-secondary" onClick={() => fileInput.current?.click()}>
                {avatar ? 'Change photo' : 'Upload photo'}
              </button>
              {avatar && (
                <button type="button" className="text-btn" onClick={() => { setAvatar(null); setStatus(null) }}>
                  Remove
                </button>
              )}
            </div>
            <span className="field-hint">JPEG, PNG or WebP. We crop it to a square.</span>
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={handleFile} />
          </div>
        </div>

        <label>
          Display name
          <input name="displayName" value={form.displayName} onChange={handleChange} maxLength={40} autoComplete="name" />
        </label>
        <label>
          Username
          <span className="input-prefix">
            <span aria-hidden="true">@</span>
            <input name="username" value={form.username} onChange={handleChange} maxLength={20} autoComplete="username" />
          </span>
        </label>
        <label className="is-wide">
          Home city or neighbourhood
          <input name="location" value={form.location} onChange={handleChange} maxLength={60} placeholder="Old Medina, Tunis" />
        </label>
        <label className="is-wide">
          <span className="label-row">
            Bio
            <span className={`char-count${form.bio.length > BIO_MAX ? ' is-over' : ''}`}>{form.bio.length}/{BIO_MAX}</span>
          </span>
          <textarea
            name="bio"
            value={form.bio}
            onChange={handleChange}
            rows={3}
            maxLength={BIO_MAX}
            placeholder="Where you like to wander, what you always order…"
          />
        </label>

        <FormStatus status={status} />

        <div className="account-actions">
          <button type="submit" className="btn-primary" disabled={!isDirty || isSaving}>
            {isSaving ? 'Saving…' : 'Save profile'}
          </button>
        </div>
      </form>
    </Panel>
  )
}

// ------------------------------------------------------------ email/password

function EmailForm({ user, onUserChange }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState(null)
  const [isSaving, setIsSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setIsSaving(true)
    try {
      const updated = await changeEmail(email.trim(), password)
      await onUserChange(updated)
      setEmail('')
      setPassword('')
      setStatus({ type: 'success', message: 'Email updated.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form className="account-form" onSubmit={handleSubmit}>
      <h3 className="account-subhead">Email</h3>
      <p className="account-note is-wide">Currently <strong>{user.email}</strong></p>
      <label>
        New email
        <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setStatus(null) }} autoComplete="email" required />
      </label>
      <label>
        Current password
        <input type="password" value={password} onChange={(e) => { setPassword(e.target.value); setStatus(null) }} autoComplete="current-password" required />
      </label>
      <FormStatus status={status} />
      <div className="account-actions">
        <button type="submit" className="btn-secondary" disabled={!email || !password || isSaving}>
          {isSaving ? 'Saving…' : 'Update email'}
        </button>
      </div>
    </form>
  )
}

function PasswordForm({ onUserChange }) {
  const empty = { current: '', next: '', confirm: '' }
  const [form, setForm] = useState(empty)
  const [status, setStatus] = useState(null)
  const [isSaving, setIsSaving] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setStatus(null)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (form.next.length < 8) {
      setStatus({ type: 'error', message: 'New password must be at least 8 characters.' })
      return
    }
    if (form.next !== form.confirm) {
      setStatus({ type: 'error', message: 'The new passwords don’t match.' })
      return
    }
    setIsSaving(true)
    try {
      const updated = await changePassword(form.current, form.next)
      await onUserChange(updated)
      setForm(empty)
      setStatus({ type: 'success', message: 'Password changed. Your other devices have been signed out.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form className="account-form" onSubmit={handleSubmit}>
      <h3 className="account-subhead">Password</h3>
      <label className="is-wide">
        Current password
        <input type="password" name="current" value={form.current} onChange={handleChange} autoComplete="current-password" required />
      </label>
      <label>
        New password
        <input type="password" name="next" value={form.next} onChange={handleChange} autoComplete="new-password" placeholder="At least 8 characters" required />
      </label>
      <label>
        Confirm new password
        <input type="password" name="confirm" value={form.confirm} onChange={handleChange} autoComplete="new-password" required />
      </label>
      <FormStatus status={status} />
      <div className="account-actions">
        <button type="submit" className="btn-secondary" disabled={!form.current || !form.next || !form.confirm || isSaving}>
          {isSaving ? 'Saving…' : 'Change password'}
        </button>
      </div>
    </form>
  )
}

// ------------------------------------------------------------ all sessions

// "Signed in on a shared or lost device?" Ends every session, this one included.
function SignOutEverywhere({ onSignedOut }) {
  const [isConfirming, setIsConfirming] = useState(false)
  const [isWorking, setIsWorking] = useState(false)
  const [status, setStatus] = useState(null)

  async function handleConfirm() {
    setIsWorking(true)
    try {
      await logoutEverywhere()
      await onSignedOut()
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
      setIsWorking(false)
    }
  }

  return (
    <div className="account-sessions">
      <p className="account-note">
        Signed in on a shared or lost device? Sign out everywhere, including here.
        You’ll stay signed out on every device until you sign in again.
      </p>
      {isConfirming ? (
        <div className="account-sessions-actions">
          <button type="button" className="btn-secondary" onClick={() => setIsConfirming(false)} disabled={isWorking}>
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={handleConfirm} disabled={isWorking}>
            {isWorking ? 'Signing out…' : 'Yes, sign out everywhere'}
          </button>
        </div>
      ) : (
        <div className="account-sessions-actions">
          <button type="button" className="btn-secondary" onClick={() => setIsConfirming(true)}>
            Sign out of all devices
          </button>
        </div>
      )}
      <FormStatus status={status} />
    </div>
  )
}

// ----------------------------------------------------------------- danger zone

function DeleteAccount({ onDeleted }) {
  const [isConfirming, setIsConfirming] = useState(false)
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)

  async function handleDelete(event) {
    event.preventDefault()
    setIsDeleting(true)
    try {
      await deleteAccount(password)
      await onDeleted()
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
      setIsDeleting(false)
    }
  }

  return (
    <Panel eyebrow="Danger zone" title="Delete your account" className="is-danger">
      <p className="account-note">
        This permanently removes your account and every gem you&rsquo;ve shared. It can&rsquo;t be undone.
      </p>
      {isConfirming ? (
        <form className="account-form" onSubmit={handleDelete}>
          <label className="is-wide">
            Type your password to confirm
            <input type="password" value={password} onChange={(e) => { setPassword(e.target.value); setStatus(null) }} autoComplete="current-password" autoFocus required />
          </label>
          <FormStatus status={status} />
          <div className="account-actions">
            <button type="button" className="btn-secondary" onClick={() => { setIsConfirming(false); setPassword(''); setStatus(null) }}>
              Keep my account
            </button>
            <button type="submit" className="btn-danger" disabled={!password || isDeleting}>
              {isDeleting ? 'Deleting…' : 'Delete forever'}
            </button>
          </div>
        </form>
      ) : (
        <div className="account-actions is-start">
          <button type="button" className="btn-danger" onClick={() => setIsConfirming(true)}>
            Delete my account
          </button>
        </div>
      )}
    </Panel>
  )
}

// --------------------------------------------------------------------- page

function SpotList({ spots, status, emptyIcon, emptyTitle, emptyText, emptyAction, cardHandlers }) {
  if (status === 'loading') {
    return (
      <div className="account-spot-grid" aria-busy="true">
        <span className="visually-hidden" role="status">Loading gems…</span>
        <SpotCardSkeleton />
        <SpotCardSkeleton />
      </div>
    )
  }
  if (status === 'error') {
    return (
      <StateMessage compact tone="error" icon="tea" title="Your gems didn’t load">
        Check your connection, then reload the page.
      </StateMessage>
    )
  }
  if (spots.length === 0) {
    return (
      <StateMessage compact icon={emptyIcon} title={emptyTitle} actions={emptyAction}>
        {emptyText}
      </StateMessage>
    )
  }
  return (
    <div className="account-spot-grid">
      {spots.map((spot) => (
        <SpotCard key={spot.id} spot={spot} isFavourite={spot.isFavourite} {...cardHandlers} />
      ))}
    </div>
  )
}

function AccountPage({ user, isAuthReady, spots, spotsStatus, onSignIn, onUserChange, onAccountDeleted, onSignedOutEverywhere, onAddGem, cardHandlers }) {
  if (!isAuthReady) {
    return <main className="account"><AccountSkeleton /></main>
  }

  if (!user) {
    return (
      <main className="account">
        <div className="account-signed-out">
          <span className="eyebrow">Your account</span>
          <h1>Sign in to see your account</h1>
          <p>Your profile, your gems and your favourites live here.</p>
          <button type="button" className="btn-primary" onClick={onSignIn}>Sign in</button>
        </div>
      </main>
    )
  }

  const shared = spots.filter((spot) => spot.author?.id === user.id)
  const favourites = spots.filter((spot) => spot.isFavourite)
  // counts read "–" until the gems have actually loaded, never a misleading 0
  const countOf = (list) => (spotsStatus === 'ready' ? list.length : '–')

  return (
    <main className="account">
      <SectionLink section="discover" className="back-link">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M14.5 5.5 8 12l6.5 6.5" />
        </svg>
        Back to the gems
      </SectionLink>

      <header className="account-hero">
        <Avatar person={user} size={128} className="avatar-xl" />
        <div className="account-hero-text">
          <span className="eyebrow">Member since {memberSince(user.createdAt)}</span>
          <h1>{user.displayName || user.username}</h1>
          <p className="account-handle">
            @{user.username}
            {user.location && <span> · {user.location}</span>}
          </p>
          {user.bio && <p className="account-bio">{user.bio}</p>}
        </div>
        <dl className="account-stats">
          <div>
            <dt>Gems shared</dt>
            <dd>{countOf(shared)}</dd>
          </div>
          <div>
            <dt>Favourites</dt>
            <dd>{countOf(favourites)}</dd>
          </div>
        </dl>
      </header>

      <div className="account-columns">
        <ProfilePanel user={user} onUserChange={onUserChange} />

        <Panel eyebrow="Sign-in details" title="Email & password">
          <EmailForm user={user} onUserChange={onUserChange} />
          <div className="account-divider" />
          <PasswordForm onUserChange={onUserChange} />
          <div className="account-divider" />
          <SignOutEverywhere onSignedOut={onSignedOutEverywhere} />
        </Panel>
      </div>

      <Panel eyebrow="Your gems" title={`Shared by you (${countOf(shared)})`} className="is-full">
        <SpotList
          spots={shared}
          status={spotsStatus}
          emptyIcon="gem"
          emptyTitle="You haven’t shared a gem yet"
          emptyText="Know a place the guidebooks missed? Add it for everyone."
          emptyAction={<button type="button" className="btn-primary" onClick={onAddGem}>Share a gem</button>}
          cardHandlers={cardHandlers}
        />
      </Panel>

      <Panel eyebrow="Saved" title={`Your favourites (${countOf(favourites)})`} className="is-full">
        <SpotList
          spots={favourites}
          status={spotsStatus}
          emptyIcon="seal"
          emptyTitle="Nothing saved yet"
          emptyText="Tap the ♡ on any gem to keep it here."
          emptyAction={<SectionLink section="collection" className="btn-secondary">Browse the gems</SectionLink>}
          cardHandlers={cardHandlers}
        />
      </Panel>

      <DeleteAccount onDeleted={onAccountDeleted} />
    </main>
  )
}

export default AccountPage
