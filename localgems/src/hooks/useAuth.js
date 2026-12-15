import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchCurrentUser, loginUser, logoutUser, registerUser } from '../data/api'

// Who is signed in, plus a gate for actions that need an account:
//   requireAuth(action, reason) runs the action now if signed in; otherwise it
//   opens the sign-in window and runs the action right after a successful sign-in.
// onAccountChange: called after sign-in and sign-out (App reloads the spots, since
// favourites and remove rights depend on who is asking). Awaited before the pending action.
// onSignedOutElsewhere: called when this device finds its session was ended
// because the account signed in on another device.
export function useAuth({ onAccountChange, onSignedOutElsewhere } = {}) {
  const [user, setUser] = useState(null)
  const [isReady, setIsReady] = useState(false)
  const [prompt, setPrompt] = useState(null) // null = closed, else { reason }
  const pendingAction = useRef(null)

  useEffect(() => {
    fetchCurrentUser()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setIsReady(true))
  }, [])

  // Only one device stays signed in: signing in somewhere else ends this
  // session. Check again whenever the tab comes back into view, so this
  // device shows it is signed out straight away instead of on its next action.
  const userRef = useRef(user)
  useEffect(() => {
    userRef.current = user
  }, [user])
  useEffect(() => {
    async function recheck() {
      if (document.visibilityState !== 'visible' || !userRef.current) return
      try {
        const current = await fetchCurrentUser()
        if (!current && userRef.current) {
          setUser(null)
          onSignedOutElsewhere?.()
          onAccountChange?.()
        }
      } catch {
        // offline or the server is down: keep things as they are
      }
    }
    document.addEventListener('visibilitychange', recheck)
    window.addEventListener('focus', recheck)
    return () => {
      document.removeEventListener('visibilitychange', recheck)
      window.removeEventListener('focus', recheck)
    }
  }, [onAccountChange, onSignedOutElsewhere])

  const requireAuth = useCallback((action, reason) => {
    if (user) {
      action()
      return
    }
    pendingAction.current = action
    setPrompt({ reason })
  }, [user])

  // mode: 'login' (default), 'register' or 'forgot' (ask for a reset link)
  const openSignIn = useCallback((mode = 'login') => {
    pendingAction.current = null
    setPrompt({ reason: null, mode: typeof mode === 'string' ? mode : 'login' })
  }, [])

  const closePrompt = useCallback(() => {
    pendingAction.current = null
    setPrompt(null)
  }, [])

  async function finishSignIn(signedInUser) {
    setUser(signedInUser)
    setPrompt(null)
    const action = pendingAction.current
    pendingAction.current = null
    await onAccountChange?.()
    action?.()
  }

  async function login(identifier, password) {
    await finishSignIn(await loginUser(identifier, password))
  }

  async function register(details) {
    await finishSignIn(await registerUser(details))
  }

  async function logout() {
    await logoutUser()
    setUser(null)
    await onAccountChange?.()
  }

  // The server said the session is gone (e.g. it expired): forget the user.
  const handleSessionExpired = useCallback(() => setUser(null), [])

  // The account page saved a change: show the updated profile everywhere.
  const setCurrentUser = useCallback((updated) => setUser(updated), [])

  return {
    user, isReady, prompt, requireAuth, openSignIn, closePrompt,
    login, register, logout, handleSessionExpired, setCurrentUser,
  }
}
