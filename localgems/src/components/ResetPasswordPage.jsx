import { useEffect, useRef, useState } from 'react'
import StateMessage from './StateMessage'
import { checkResetToken, resetPassword } from '../data/api'

const MIN_PASSWORD = 8

// Where the link in a password-reset email lands: #/reset-password?token=…
// onDone(user): the new password is set and this browser is signed in.
// onRequestNew(): open the sign-in window at "Forgot your password?".
function ResetPasswordPage({ token, onDone, onRequestNew }) {
  const [status, setStatus] = useState(token ? 'checking' : 'invalid') // 'checking' | 'valid' | 'invalid' | 'error'
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const field = useRef(null)

  // Take the token out of the address bar (and so out of the browser's
  // history) as soon as it's read; this page keeps it in memory.
  useEffect(() => {
    if (window.location.hash.includes('token=')) {
      window.history.replaceState(null, '', '#/reset-password')
    }
  }, [])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    checkResetToken(token)
      .then((result) => {
        if (cancelled) return
        setStatus(result.valid ? 'valid' : 'invalid')
        setUsername(result.username ?? '')
      })
      .catch(() => !cancelled && setStatus('error'))
    return () => { cancelled = true }
  }, [token])

  useEffect(() => {
    if (status === 'valid') field.current?.focus()
  }, [status])

  async function handleSubmit(event) {
    event.preventDefault()
    if (password.length < MIN_PASSWORD) {
      setError(`Your new password must be at least ${MIN_PASSWORD} characters.`)
      return
    }
    if (password !== confirm) {
      setError('The two passwords don’t match.')
      return
    }
    setError('')
    setIsSaving(true)
    try {
      onDone(await resetPassword(token, password))
    } catch (err) {
      if (err.status === 410) setStatus('invalid')
      else setError(err.message || 'Something went wrong. Please try again.')
      setIsSaving(false)
    }
  }

  if (status === 'checking') {
    return <main className="account reset-page" aria-busy="true"><p className="reset-checking" role="status">Checking your link…</p></main>
  }

  if (status === 'invalid' || status === 'error') {
    return (
      <main className="account reset-page">
        <StateMessage
          tone={status === 'error' ? 'error' : undefined}
          icon="key"
          title={status === 'error' ? 'We couldn’t check your link' : 'This link has expired'}
          actions={(
            <>
              {status === 'error' && (
                <button type="button" className="btn-secondary" onClick={() => window.location.reload()}>Try again</button>
              )}
              <button type="button" className="btn-primary" onClick={onRequestNew}>Send a new link</button>
            </>
          )}
        >
          {status === 'error'
            ? 'Check your connection and try again.'
            : 'Reset links work once, for an hour. Ask for a new one and use the newest email.'}
        </StateMessage>
      </main>
    )
  }

  return (
    <main className="account reset-page">
      <section className="account-panel">
        <header className="account-panel-head">
          <span className="eyebrow">Reset password</span>
          <h2>Choose a new password{username && <> for <span className="reset-handle">@{username}</span></>}</h2>
        </header>
        <form className="account-form" onSubmit={handleSubmit} noValidate>
          <label className="is-wide">
            New password
            <input
              ref={field}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              placeholder={`At least ${MIN_PASSWORD} characters`}
              required
            />
          </label>
          <label className="is-wide">
            Type it again
            <input
              type="password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
              required
            />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <p className="account-note is-wide">
            You’ll be signed in here, and signed out everywhere else.
          </p>
          <div className="account-actions is-wide">
            <button type="submit" className="btn-primary" disabled={isSaving}>
              {isSaving ? 'Saving…' : 'Save new password'}
            </button>
          </div>
        </form>
      </section>
    </main>
  )
}

export default ResetPasswordPage
