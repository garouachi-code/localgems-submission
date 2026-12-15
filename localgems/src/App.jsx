import { useCallback, useEffect, useRef, useState } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router'
import { fetchSpots, createSpot, toggleSpotFavourite, deleteSpot, rateSpot, clearSpotRating, reportContent, updateSpot } from './data/api'
import { DEFAULT_SORT, SORTS, NEEDS_POSITION } from './data/search'
import { usePosition } from './hooks/usePosition'
import { useTheme } from './hooks/useTheme'
import { useToasts } from './hooks/useToasts'
import { useAuth } from './hooks/useAuth'
import { gemPath } from './routes/paths'
import { useGoToSection } from './routes/useGoToSection'
import { RequireAuth, RequireAdmin } from './routes/ProtectedRoute'
import ScrollManager from './routes/ScrollManager'
import GemRoute from './routes/GemRoute'
import ProfileRoute from './routes/ProfileRoute'
import ResetPasswordRoute from './routes/ResetPasswordRoute'
import Navbar from './components/Navbar'
import HomePage from './components/HomePage'
import NotFoundPage from './components/NotFoundPage'
import { AccountSkeleton } from './components/Skeletons'
import Footer from './components/Footer'
import AddGemForm from './components/AddGemForm'
import AuthModal from './components/AuthModal'
import ToastStack from './components/ToastStack'
import AccountPage from './components/AccountPage'
import ReportDialog from './components/ReportDialog'
import ModerationPage from './components/ModerationPage'
import FeedPage from './components/FeedPage'
import './App.css'
import './account.css'
import './ratings.css'
import './gem-page.css'
import './comments.css'
import './states.css'
import './moderation.css'
import './map.css'
import './gallery.css'
import './feed.css'
import './routing.css'

// Routes that redirect signed-out visitors (see routes/ProtectedRoute.jsx)
const MEMBERS_ONLY = ['/account', '/moderation']

function App() {
  const [spots, setSpots] = useState([])
  const [activeVibe, setActiveVibe] = useState('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(() => {
    const saved = localStorage.getItem('localgems-sort')
    return SORTS.some((option) => option.value === saved) && !NEEDS_POSITION.has(saved) ? saved : DEFAULT_SORT
  })
  const [view, setView] = useState(() => (localStorage.getItem('localgems-view') === 'map' ? 'map' : 'grid'))
  const { position, locate } = usePosition()
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [reportTarget, setReportTarget] = useState(null) // null, or { type, id, label }
  const [editingSpot, setEditingSpot] = useState(null) // the gem whose edit form is open
  const [status, setStatus] = useState('loading') // 'loading' | 'ready' | 'error'
  const { theme, toggleTheme } = useTheme()
  const { toasts, showToast } = useToasts()
  const location = useLocation()
  const navigate = useNavigate()
  const goToSection = useGoToSection()

  // Spots come back shaped for whoever is signed in (their favourites, what they
  // may remove), so they're reloaded whenever someone signs in or out.
  const loadSpots = useCallback(() => (
    fetchSpots()
      .then((data) => {
        setSpots(data)
        setStatus('ready')
      })
      .catch(() => setStatus('error'))
  ), [])

  const handleSignedOutElsewhere = useCallback(() => {
    showToast('You were signed out because your account signed in on another device')
  }, [showToast])

  const auth = useAuth({ onAccountChange: loadSpots, onSignedOutElsewhere: handleSignedOutElsewhere })

  useEffect(() => {
    loadSpots()
  }, [loadSpots])

  // A route guard sent the visitor here (see routes/ProtectedRoute.jsx):
  //   signIn: open the sign-in window; once signed in, go back to the page
  //           they asked for (state.from)
  //   notice: say why they were turned away
  // Each redirect is handled once (the ref remembers it), so a re-render or
  // React's development double-run doesn't show the toast twice.
  const { requireAuth } = auth
  const handledRedirect = useRef(null)
  useEffect(() => {
    const { from, signIn, notice, reason } = location.state ?? {}
    if ((!signIn && !notice) || handledRedirect.current === location.key) return
    handledRedirect.current = location.key
    // forget the redirect, so reloading the page doesn't repeat it
    navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: null })
    if (notice) showToast(notice)
    if (signIn) {
      const back = from ? { pathname: from.pathname, search: from.search } : '/'
      requireAuth(() => navigate(back, { replace: true }), reason)
    }
  }, [location, requireAuth, showToast, navigate])

  // "Try again" after the collection failed to load: show the skeletons again.
  function retrySpots() {
    setStatus('loading')
    loadSpots()
  }

  // "Nearest to me" asks the browser where the visitor is first; if they say
  // no (or it can't tell), the previous order stays. That choice isn't
  // remembered, so a later visit never opens with a location prompt.
  async function handleSortChange(next) {
    if (!NEEDS_POSITION.has(next)) {
      setSort(next)
      localStorage.setItem('localgems-sort', next)
      return
    }
    const previous = sort
    setSort(next)
    try {
      await locate()
    } catch (error) {
      setSort(previous)
      showToast(error.message)
    }
  }

  function handleViewChange(next) {
    setView(next)
    localStorage.setItem('localgems-view', next)
  }

  // Runs a server action; if the session has quietly expired, asks the visitor
  // to sign in again and then retries the same action.
  async function withSession(action, reason) {
    try {
      await action()
    } catch (error) {
      if (error.status === 401) {
        auth.handleSessionExpired()
        auth.requireAuth(() => withSession(action, reason), reason)
        return
      }
      showToast(error.message || 'Something went wrong')
    }
  }

  function handleAddGemClick() {
    auth.requireAuth(() => setIsFormOpen(true), 'Sign in to share a gem with the city.')
  }

  async function handleAddSpot(newSpot) {
    const saved = await createSpot(newSpot)
    setSpots((current) => [...current, saved])
    showToast('Gem added to the collection')
  }

  function handleToggleFavourite(id) {
    auth.requireAuth(
      () => withSession(async () => {
        const updated = await toggleSpotFavourite(id)
        setSpots((current) => current.map((spot) => (spot.id === id ? updated : spot)))
        showToast(updated.isFavourite ? 'Added to favourites' : 'Removed from favourites')
      }, 'Sign in to save your favourite gems.'),
      'Sign in to save your favourite gems.',
    )
  }

  // Saving the edit form; errors (other than an expired session) show in the form.
  async function handleEditSpot(details) {
    const id = editingSpot.id
    try {
      replaceSpot(await updateSpot(id, details))
      showToast('Changes saved')
    } catch (error) {
      if (error.status !== 401) throw error
      const spot = editingSpot
      setEditingSpot(null)
      auth.handleSessionExpired()
      auth.requireAuth(() => setEditingSpot(spot), 'Sign in to edit your gem.')
      throw new Error('Please sign in again.')
    }
  }

  function replaceSpot(updated) {
    setSpots((current) => current.map((spot) => (spot.id === updated.id ? updated : spot)))
  }

  // a few fields changed (a new cover, the comment count): merge them into that gem
  function patchSpot(id, changes) {
    setSpots((current) => current.map((spot) => (spot.id === id ? { ...spot, ...changes } : spot)))
  }

  function handleRate(id, stars) {
    const reason = 'Sign in to rate the gems you’ve visited.'
    auth.requireAuth(
      () => withSession(async () => {
        replaceSpot(await rateSpot(id, stars))
        showToast(`You gave it ${stars} ${stars === 1 ? 'star' : 'stars'}`)
      }, reason),
      reason,
    )
  }

  function handleClearRating(id) {
    withSession(async () => {
      replaceSpot(await clearSpotRating(id))
      showToast('Rating removed')
    }, 'Sign in to manage your ratings.')
  }

  function handleRemoveSpot(id) {
    withSession(async () => {
      await deleteSpot(id)
      setSpots((current) => current.filter((spot) => spot.id !== id))
      // the page you were reading is gone: back to the collection
      if (location.pathname === gemPath(id)) goToSection('collection')
      showToast('Gem removed')
    }, 'Sign in to manage your gems.')
  }

  // "Report" on a gem or a comment: sign in first, then pick a reason.
  function handleReport(target) {
    auth.requireAuth(() => setReportTarget(target), 'Sign in to report a problem.')
  }

  const closeReport = useCallback(() => setReportTarget(null), [])

  async function handleSubmitReport(reason, details) {
    const target = reportTarget
    try {
      const { alreadyReported } = await reportContent(target.type, target.id, reason, details)
      setReportTarget(null)
      showToast(alreadyReported ? 'You’ve already reported this. Thanks.' : 'Thanks. A moderator will take a look.')
    } catch (error) {
      if (error.status !== 401) throw error // shown in the dialog
      setReportTarget(null)
      auth.handleSessionExpired()
      auth.requireAuth(() => setReportTarget(target), 'Sign in to report a problem.')
    }
  }

  async function handleLogin(identifier, password) {
    await auth.login(identifier, password)
    showToast('Welcome back')
  }

  async function handleRegister(details) {
    await auth.register(details)
    showToast('Welcome to LocalGems')
  }

  async function handleLogout() {
    // signing out on a members-only page goes home first, so the route guard
    // doesn't treat it as "signed out, please sign in" and open the sign-in window
    if (MEMBERS_ONLY.includes(location.pathname)) navigate('/')
    await auth.logout()
    showToast('Signed out')
  }

  // The account page saved a change: update the header and reload the spots,
  // since cards show the author's name and photo.
  async function handleUserChange(updated) {
    auth.setCurrentUser(updated)
    await loadSpots()
  }

  // Leaving the account page happens in the same update as forgetting the
  // user, so the route guard never sees "signed out on /account".
  async function handleSignedOutEverywhere() {
    goToSection('discover')
    auth.handleSessionExpired()
    await loadSpots()
    showToast('Signed out on all devices')
  }

  // A reset link was used: the server set the new password and signed this browser in.
  async function handlePasswordReset(user) {
    auth.setCurrentUser(user)
    await loadSpots()
    goToSection('discover')
    showToast('Password changed. You’re signed in.')
  }

  async function handleAccountDeleted() {
    goToSection('discover')
    auth.handleSessionExpired()
    await loadSpots()
    showToast('Your account has been deleted')
  }

  const cardHandlers = {
    onToggleFavourite: handleToggleFavourite,
    onRemoveSpot: handleRemoveSpot,
    onOpenDetail: (spot) => navigate(gemPath(spot.id)),
  }

  // what the gallery and the comments need to act for the signed-in member
  const sessionProps = {
    user: auth.user,
    requireAuth: auth.requireAuth,
    run: withSession,
    notify: showToast,
    onReport: handleReport,
  }

  // shown by the route guards while we ask the server who is signed in
  const checkingSession = <main className="account" aria-busy="true"><AccountSkeleton /></main>

  return (
    <div className="page" id="top">
      <ScrollManager />

      <Navbar
        user={auth.user}
        isAuthReady={auth.isReady}
        onSignIn={auth.openSignIn}
        onSignOut={handleLogout}
        onAddGemClick={handleAddGemClick}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <Routes>
        {/* static routes */}
        <Route
          path="/"
          element={(
            <HomePage
              spots={spots}
              status={status}
              onRetry={retrySpots}
              onAddGem={handleAddGemClick}
              cardHandlers={cardHandlers}
              query={query}
              onQueryChange={setQuery}
              activeVibe={activeVibe}
              onChangeVibe={setActiveVibe}
              sort={sort}
              onSortChange={handleSortChange}
              view={view}
              onViewChange={handleViewChange}
              position={position}
            />
          )}
        />
        <Route
          path="/feed"
          element={(
            <FeedPage
              user={auth.user}
              spots={spots}
              requireAuth={auth.requireAuth}
              run={withSession}
              notify={showToast}
              onToggleFavourite={handleToggleFavourite}
              onAddGem={handleAddGemClick}
              onCommentAdded={(spotId) => setSpots((current) => current.map((spot) => (
                spot.id === spotId ? { ...spot, commentCount: (spot.commentCount ?? 0) + 1 } : spot
              )))}
            />
          )}
        />
        <Route
          path="/reset-password"
          element={<ResetPasswordRoute onDone={handlePasswordReset} onRequestNew={() => auth.openSignIn('forgot')} />}
        />

        {/* dynamic routes: the part after the colon is read with useParams() */}
        <Route
          path="/gem/:id"
          element={(
            <GemRoute
              spots={spots}
              status={status}
              onRetry={retrySpots}
              onToggleFavourite={handleToggleFavourite}
              onRate={handleRate}
              onClearRating={handleClearRating}
              onRemove={handleRemoveSpot}
              onReport={handleReport}
              onEdit={setEditingSpot}
              cardHandlers={cardHandlers}
              sessionProps={sessionProps}
              onPatchSpot={patchSpot}
            />
          )}
        />
        <Route
          path="/u/:username"
          element={<ProfileRoute currentUser={auth.user} spots={spots} spotsStatus={status} cardHandlers={cardHandlers} />}
        />

        {/* protected routes: signed-out visitors are redirected home and asked to sign in */}
        <Route element={<RequireAuth user={auth.user} isReady={auth.isReady} reason="Sign in to see your account." fallback={checkingSession} />}>
          <Route
            path="/account"
            element={(
              <AccountPage
                user={auth.user}
                isAuthReady={auth.isReady}
                spots={spots}
                spotsStatus={status}
                onSignIn={auth.openSignIn}
                onUserChange={handleUserChange}
                onAccountDeleted={handleAccountDeleted}
                onSignedOutEverywhere={handleSignedOutEverywhere}
                onAddGem={handleAddGemClick}
                cardHandlers={cardHandlers}
              />
            )}
          />
        </Route>
        {/* moderators only: everyone else is redirected home with a notice */}
        <Route element={<RequireAdmin user={auth.user} isReady={auth.isReady} fallback={checkingSession} />}>
          <Route
            path="/moderation"
            element={(
              <ModerationPage
                user={auth.user}
                isAuthReady={auth.isReady}
                onSignIn={auth.openSignIn}
                run={withSession}
                notify={showToast}
                onContentRemoved={loadSpots}
              />
            )}
          />
        </Route>

        {/* anything else */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>

      <Footer />
      <AddGemForm
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSave={handleAddSpot}
      />

      {editingSpot && (
        <AddGemForm
          isOpen
          spot={editingSpot}
          onClose={() => setEditingSpot(null)}
          onSave={handleEditSpot}
        />
      )}

      <AuthModal
        prompt={auth.prompt}
        onClose={auth.closePrompt}
        onLogin={handleLogin}
        onRegister={handleRegister}
      />

      {reportTarget && (
        <ReportDialog target={reportTarget} onClose={closeReport} onSubmit={handleSubmitReport} />
      )}

      <ToastStack toasts={toasts} />
    </div>
  )
}

export default App
