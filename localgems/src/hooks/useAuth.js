import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchCurrentUser, loginUser, logoutUser, registerUser } from '../data/api'

// Who is signed in, plus a gate for actions that need an account:
//   requireAuth(action, reason) runs the action now if signed in; otherwise it
//   opens the sign-in window and runs the action right after a successful sign-in.
// onAccountChange: called after sign-in and sign-out (App reloads the spots, since
// favourites and remove rights depend on who is asking). Awaited before the pending action.
export function useAuth({ onAccountChange } = {}) {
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

  const requireAuth = useCallback((action, reason) => {
    if (user) {
      action()
      return
    }
    pendingAction.current = action
    setPrompt({ reason })
  }, [user])

  const openSignIn = useCallback(() => {
    pendingAction.current = null
    setPrompt({ reason: null })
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
