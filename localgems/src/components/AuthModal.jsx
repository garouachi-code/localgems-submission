import { useEffect, useRef, useState } from 'react'
import Wordmark from './Wordmark'

const emptyForm = { identifier: '', username: '', displayName: '', email: '', password: '' }

// Sign in / create account. `reason` explains why it opened ("Sign in to add a gem").
function AuthModal({ prompt, onClose, onLogin, onRegister }) {
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const firstField = useRef(null)

  const isOpen = prompt !== null

  useEffect(() => {
    if (!isOpen) return
    firstField.current?.focus()
    function onKey(event) {
      if (event.key === 'Escape') {
        setError('')
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, mode, onClose])

  if (!isOpen) return null

  function handleClose() {
    setError('')
    onClose()
  }

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function switchMode(next) {
    setMode(next)
    setError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (mode === 'register') {
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(form.username.trim())) {
        setError('Username must be 3–20 characters: letters, numbers or _.')
        return
      }
      if (form.password.length < 8) {
        setError('Password must be at least 8 characters.')
        return
      }
    }

    setIsSubmitting(true)
    try {
      if (mode === 'login') {
        await onLogin(form.identifier, form.password)
      } else {
        await onRegister({
          username: form.username.trim(),
          displayName: form.displayName.trim(),
          email: form.email.trim(),
          password: form.password,
        })
      }
      setForm(emptyForm)
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const isLogin = mode === 'login'

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div
        className="modal auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="modal-close" onClick={handleClose} aria-label="Close">
          ✕
        </button>

        <div className="auth-head">
          <Wordmark size="modal" />
          <h2 id="auth-title">{isLogin ? 'Welcome back' : 'Join LocalGems'}</h2>
          <p className="auth-reason">
            {prompt.reason ?? (isLogin
              ? 'Sign in to share gems and keep your favourites.'
              : 'Create an account to share the places you love.')}
          </p>
        </div>

        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={isLogin}
            className={`auth-tab${isLogin ? ' is-active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isLogin}
            className={`auth-tab${!isLogin ? ' is-active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          {isLogin ? (
            <>
              <label className="is-wide">
                Email or username
                <input
                  ref={firstField}
                  name="identifier"
                  value={form.identifier}
                  onChange={handleChange}
                  autoComplete="username"
                  required
                />
              </label>
              <label className="is-wide">
                Password
                <input
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="current-password"
                  required
                />
              </label>
            </>
          ) : (
            <>
              <label>
                Username
                <input
                  ref={firstField}
                  name="username"
                  value={form.username}
                  onChange={handleChange}
                  autoComplete="username"
                  placeholder="sara_k"
                  required
                />
              </label>
              <label>
                Display name
                <input
                  name="displayName"
                  value={form.displayName}
                  onChange={handleChange}
                  autoComplete="name"
                  placeholder="Sara"
                />
              </label>
              <label className="is-wide">
                Email
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  autoComplete="email"
                  required
                />
              </label>
              <label className="is-wide">
                Password
                <input
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  required
                />
              </label>
            </>
          )}

          {error && <p className="form-error" role="alert">{error}</p>}

          <button type="submit" className="btn-primary auth-submit" disabled={isSubmitting}>
            {isSubmitting ? 'One moment…' : isLogin ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <p className="auth-switch">
          {isLogin ? 'New here? ' : 'Already have an account? '}
          <button type="button" onClick={() => switchMode(isLogin ? 'register' : 'login')}>
            {isLogin ? 'Create an account' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  )
}

export default AuthModal
