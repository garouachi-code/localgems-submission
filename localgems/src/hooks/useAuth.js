import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchCurrentUser, loginUser, logoutUser, registerUser } from '../data/api'

// useAuth: who is signed in, and a gate for actions that need an account.
//
// It lives inside App (App calls useAuth once), so its state is App's state:
// every set...() here makes React run App again, and App passes the new
// values down (the user to the pages, `prompt` to the sign-in window).
//
// Every flow below follows the same three moves:
//   ask    → a page or App calls one of the functions returned at the end
//   check  → useAuth asks the server through data/api.js
//   update → set...() saves the answer, React redraws App, pages see it
//
// The four flows, and the step numbers used in the comments:
//   A. Opening the app: "who am I?"            A1 to A4
//   B. The gate: ♥ clicked while signed out    B1 to B8
//   C. Signing out                             C1 to C3
//   D. Signed out on another device            D1 to D4
//
// App passes two "call me when..." functions:
//   onAccountChange: someone signed in or out. App gives loadSpots, because
//     favourites, your ratings and edit rights depend on who is asking.
//     It is awaited before a waiting action runs.
//   onSignedOutElsewhere: this device found its session was ended because
//     the account signed in on another device. App shows a message.
export function useAuth({ onAccountChange, onSignedOutElsewhere } = {}) {
  // Who is signed in. null = nobody.
  const [user, setUser] = useState(null)
  // Has the server answered "who am I?" yet? The route guard waits for this,
  // so a member who refreshes /account is not sent away before we know.
  const [isReady, setIsReady] = useState(false)
  // The sign-in window. null = closed; { reason } = open with that message,
  // e.g. { reason: 'Sign in to save favourites' }. App passes it to AuthModal.
  const [prompt, setPrompt] = useState(null)
  // The action waiting for a sign-in, e.g. "save Cafe Lumiere to favourites".
  // useRef: kept between renders, and changing it does not redraw the screen
  // (nothing on screen shows it).
  const pendingAction = useRef(null)

  // ---------------------------------------------------------------- flow A
  // A1. App opens and calls useAuth: user is null, isReady is false.
  // A2. Once, on the first render ([] = never again): ask the server, through
  //     data/api.js, who is signed in (GET /api/auth/me, cookie attached).
  // A3. The server's loadUser checks the cookie and answers the user or null.
  // A4. Save the answer and mark the check as done. React redraws App, so the
  //     navbar shows your name and the route guard can decide.
  useEffect(() => {
    fetchCurrentUser()
      .then(setUser)
      .catch(() => setUser(null)) // server unreachable: treat as signed out
      .finally(() => setIsReady(true))
  }, [])

  // ---------------------------------------------------------------- flow D
  // Only one device stays signed in: signing in somewhere else ends this
  // session. Check again whenever the tab comes back into view, so this
  // device shows it is signed out straight away instead of on its next action.
  //
  // userRef: the listener below is created once, so reading `user` inside it
  // would keep the value from that moment. The ref always holds the latest one.
  const userRef = useRef(user)
  useEffect(() => {
    userRef.current = user
  }, [user])
  useEffect(() => {
    async function recheck() {
      // D1. You came back to the tab. Nothing to check if the tab is hidden
      //     or nobody is signed in here.
      if (document.visibilityState !== 'visible' || !userRef.current) return
      try {
        // D2. Ask the server again (GET /api/auth/me). If you signed in on
        //     your phone, this cookie's session version is out of date.
        const current = await fetchCurrentUser()
        // D3. The server says nobody, but this tab thought someone was.
        if (!current && userRef.current) {
          // D4. Forget the user, let App show a message and reload the gems.
          setUser(null)
          onSignedOutElsewhere?.()
          onAccountChange?.()
        }
      } catch {
        // offline or the server is down: keep things as they are
      }
    }
    document.addEventListener('visibilitychange', recheck) // switching tabs
    window.addEventListener('focus', recheck) // switching windows
    return () => {
      // cleanup when App goes away: stop listening
      document.removeEventListener('visibilitychange', recheck)
      window.removeEventListener('focus', recheck)
    }
  }, [onAccountChange, onSignedOutElsewhere])

  // ---------------------------------------------------------------- flow B
  // B1. A page asks App for something that needs an account (♥, rate, add a
  //     gem), and App calls requireAuth(theAction, 'Sign in to ...').
  // B2. Signed in: run the action now. Done.
  // B3. Signed out: put the action in the waiting box and open the sign-in
  //     window. React redraws App, App passes `prompt` to AuthModal, and
  //     because prompt is not null the window shows.
  // useCallback with [user]: the same function until `user` changes, so the
  // effects in App that use it don't re-run for nothing.
  const requireAuth = useCallback((action, reason) => {
    if (user) {
      action()
      return
    }
    pendingAction.current = action
    setPrompt({ reason })
  }, [user])

  // Opening the window by hand (the navbar's "Sign in"), so nothing waits.
  // mode: 'login' (default), 'register' or 'forgot' (ask for a reset link).
  // A click event passed by mistake is not a string, so it falls back to 'login'.
  const openSignIn = useCallback((mode = 'login') => {
    pendingAction.current = null
    setPrompt({ reason: null, mode: typeof mode === 'string' ? mode : 'login' })
  }, [])

  // The window was closed without signing in: the waiting action is
  // thrown away, so the ♥ from B1 is never added.
  const closePrompt = useCallback(() => {
    pendingAction.current = null
    setPrompt(null)
  }, [])

  // B6. Both login and register end here, with the user the server returned.
  async function finishSignIn(signedInUser) {
    setUser(signedInUser) // save who signed in
    setPrompt(null) // close the window
    // B7. Take the waiting action out of the box and empty it.
    const action = pendingAction.current
    pendingAction.current = null
    // B8. Reload the gems first (now with your favourites), then run the
    //     waiting action on fresh data: the ♥ turns on with no second click.
    await onAccountChange?.()
    action?.()
  }

  // B4. You press Sign in in the window: AuthModal → App → login().
  // B5. data/api.js sends POST /api/auth/login; the server checks the
  //     password and sets the cookie. A wrong password throws, so
  //     finishSignIn never runs and the window shows the error.
  async function login(identifier, password) {
    await finishSignIn(await loginUser(identifier, password))
  }

  // Same as login, but creates the account first (POST /api/auth/register).
  async function register(details) {
    await finishSignIn(await registerUser(details))
  }

  // ---------------------------------------------------------------- flow C
  // C1. You click Sign out: navbar → App → logout().
  // C2. The server deletes the cookie (POST /api/auth/logout).
  // C3. Forget the user and reload the gems as a visitor: hearts disappear.
  async function logout() {
    await logoutUser()
    setUser(null)
    await onAccountChange?.()
  }

  // An API call answered 401 (the session expired): forget the user.
  // useCallback with []: made once and never again, which is safe because it
  // only uses setUser, and React keeps setUser the same forever.
  const handleSessionExpired = useCallback(() => setUser(null), [])

  // The account page saved a change (new name, avatar): show it everywhere.
  const setCurrentUser = useCallback((updated) => setUser(updated), [])

  // What App receives from `const auth = useAuth(...)`:
  //   state:   user, isReady, prompt
  //   window:  requireAuth, openSignIn, closePrompt
  //   actions: login, register, logout
  //   helpers: handleSessionExpired, setCurrentUser
  return {
    user, isReady, prompt, requireAuth, openSignIn, closePrompt,
    login, register, logout, handleSessionExpired, setCurrentUser,
  }
}
