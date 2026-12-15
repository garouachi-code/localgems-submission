import { Suspense, lazy, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { fetchSpots, createSpot, toggleSpotFavourite, deleteSpot, rateSpot, clearSpotRating, reportContent, updateSpot } from './data/api'
import { DEFAULT_SORT, SORTS, NEEDS_POSITION, searchSpots, sortSpots } from './data/search'
import { distanceKm } from './data/geo'
import { usePosition } from './hooks/usePosition'
import { useTheme } from './hooks/useTheme'
import { useToasts } from './hooks/useToasts'
import { useAuth } from './hooks/useAuth'
import { useRoute, gemHref } from './hooks/useRoute'
import Navbar from './components/Navbar'
import FeaturedGem from './components/FeaturedGem'
import Pillars from './components/Pillars'
import VibeFilterBar from './components/VibeFilterBar'
import CollectionToolbar from './components/CollectionToolbar'
import SpotGrid from './components/SpotGrid'
import StateMessage from './components/StateMessage'
import { SpotGridSkeleton } from './components/Skeletons'
import VibeShowcase from './components/VibeShowcase'
import Footer from './components/Footer'
import AddGemForm from './components/AddGemForm'
import AuthModal from './components/AuthModal'
import ToastStack from './components/ToastStack'
import SpotPage from './components/SpotPage'
import AccountPage from './components/AccountPage'
import ReportDialog from './components/ReportDialog'
import ModerationPage from './components/ModerationPage'
import FeedPage from './components/FeedPage'
import ProfilePage from './components/ProfilePage'
import ResetPasswordPage from './components/ResetPasswordPage'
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

// Leaflet loads only when someone switches to the map
const GemMap = lazy(() => import('./components/GemMap'))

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
  // filter with the latest typed text without making typing itself feel slow
  const deferredQuery = useDeferredValue(query)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [reportTarget, setReportTarget] = useState(null) // null, or { type, id, label }
  const [editingSpot, setEditingSpot] = useState(null) // the gem whose edit form is open
  const [status, setStatus] = useState('loading') // 'loading' | 'ready' | 'error'
  const { theme, toggleTheme } = useTheme()
  const { toasts, showToast } = useToasts()
  const { route, goTo } = useRoute()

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

  // "Try again" after the collection failed to load: show the skeletons again.
  function retrySpots() {
    setStatus('loading')
    loadSpots()
  }

  // Gem of the week: the best-rated gem (ties go to the one more people rated).
  // Until anyone has rated, fall back to the hand-picked one, then any with a photo.
  const bestRated = spots
    .filter((spot) => spot.ratingCount > 0)
    .sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount)[0]
  const featuredSpot = bestRated
    ?? spots.find((spot) => spot.isFeatured)
    ?? spots.find((spot) => spot.imageUrl)
  const pageSpot = route.name === 'gem' ? spots.find((spot) => spot.id === route.id) ?? null : null
  // "More like this" on a gem's page: same vibe, best rated first
  const relatedSpots = pageSpot
    ? spots
      .filter((spot) => spot.vibe === pageSpot.vibe && spot.id !== pageSpot.id)
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
      .slice(0, 3)
    : []
  // The collection as shown: vibe filter, then search, then the chosen order.
  // Once the visitor has shared where they are, every gem on the map knows how far it is.
  const visibleSpots = useMemo(() => {
    const inVibe = activeVibe === 'all' ? spots : spots.filter((spot) => spot.vibe === activeVibe)
    const found = searchSpots(inVibe, deferredQuery)
    const measured = position
      ? found.map((spot) => (spot.location ? { ...spot, distanceKm: distanceKm(position, spot.location) } : spot))
      : found
    return sortSpots(measured, sort)
  }, [spots, activeVibe, deferredQuery, sort, position])
  const unmappedCount = visibleSpots.filter((spot) => !spot.location).length
  const isSearching = deferredQuery.trim() !== ''
  const isFiltered = isSearching || activeVibe !== 'all'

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

  function clearFilters() {
    setQuery('')
    setActiveVibe('all')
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

  function handleSelectVibe(vibe) {
    setActiveVibe(vibe)
    document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' })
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
      if (route.name === 'gem' && route.id === id) goTo('#collection')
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
    await auth.logout()
    showToast('Signed out')
  }

  // The account page saved a change: update the header and reload the spots,
  // since cards show the author's name and photo.
  async function handleUserChange(updated) {
    auth.setCurrentUser(updated)
    await loadSpots()
  }

  async function handleSignedOutEverywhere() {
    auth.handleSessionExpired()
    await loadSpots()
    goTo('#discover')
    showToast('Signed out on all devices')
  }

  // A reset link was used: the server set the new password and signed this browser in.
  async function handlePasswordReset(user) {
    auth.setCurrentUser(user)
    await loadSpots()
    goTo('#discover')
    showToast('Password changed. You’re signed in.')
  }

  async function handleAccountDeleted() {
    auth.handleSessionExpired()
    await loadSpots()
    goTo('#discover')
    showToast('Your account has been deleted')
  }

  const cardHandlers = {
    onToggleFavourite: handleToggleFavourite,
    onRemoveSpot: handleRemoveSpot,
    onOpenDetail: (spot) => goTo(gemHref(spot.id)),
  }

  return (
    <div className="page" id="top">
      <Navbar
        user={auth.user}
        isAuthReady={auth.isReady}
        onSignIn={auth.openSignIn}
        onSignOut={handleLogout}
        onAddGemClick={handleAddGemClick}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {route.name === 'gem' ? (
        <SpotPage
          key={route.id}
          spot={pageSpot}
          status={status}
          onRetry={retrySpots}
          related={relatedSpots}
          onToggleFavourite={handleToggleFavourite}
          onRate={handleRate}
          onClearRating={handleClearRating}
          onRemove={handleRemoveSpot}
          onReport={handleReport}
          onEdit={setEditingSpot}
          cardHandlers={cardHandlers}
          galleryProps={{
            user: auth.user,
            requireAuth: auth.requireAuth,
            run: withSession,
            notify: showToast,
            onReport: handleReport,
            // a new cover or photo count shows on the banner and the cards straight away
            onSpotChange: (changes) => setSpots((current) => current.map((spot) => (
              spot.id === route.id ? { ...spot, ...changes } : spot
            ))),
          }}
          commentsProps={{
            user: auth.user,
            requireAuth: auth.requireAuth,
            run: withSession,
            notify: showToast,
            onReport: handleReport,
            onCountChange: (count) => setSpots((current) => current.map((spot) => (
              spot.id === route.id ? { ...spot, commentCount: count } : spot
            ))),
          }}
        />
      ) : route.name === 'reset' ? (
        <ResetPasswordPage
          key={route.token ?? 'none'}
          token={route.token}
          onDone={handlePasswordReset}
          onRequestNew={() => auth.openSignIn('forgot')}
        />
      ) : route.name === 'profile' ? (
        <ProfilePage
          key={route.username}
          username={route.username}
          currentUser={auth.user}
          spots={spots}
          spotsStatus={status}
          cardHandlers={cardHandlers}
        />
      ) : route.name === 'feed' ? (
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
      ) : route.name === 'moderation' ? (
        <ModerationPage
          user={auth.user}
          isAuthReady={auth.isReady}
          onSignIn={auth.openSignIn}
          run={withSession}
          notify={showToast}
          onContentRemoved={loadSpots}
        />
      ) : route.name === 'account' ? (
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
      ) : (
      <main>
        <FeaturedGem spot={featuredSpot} isLoading={status === 'loading'} onOpenDetail={cardHandlers.onOpenDetail} />

        <Pillars />

        <section className="collection" id="collection">
          <p className="eyebrow">The collection</p>
          <h2 className="section-title">Discover Our Hidden Gems</h2>
          <CollectionToolbar
            query={query}
            onQueryChange={setQuery}
            sort={sort}
            onSortChange={handleSortChange}
            view={view}
            onViewChange={handleViewChange}
          />
          <VibeFilterBar activeVibe={activeVibe} onChangeVibe={setActiveVibe} />

          {status === 'ready' && isFiltered && visibleSpots.length > 0 && (
            <p className="collection-summary" role="status">
              {visibleSpots.length} {visibleSpots.length === 1 ? 'gem' : 'gems'}
              {isSearching && <> matching <strong>“{deferredQuery.trim()}”</strong></>}
              {activeVibe !== 'all' && <> in <strong>{activeVibe}</strong></>}
              <button type="button" className="text-btn" onClick={clearFilters}>Clear</button>
            </p>
          )}

          {status === 'loading' && <SpotGridSkeleton />}

          {status === 'error' && (
            <StateMessage
              tone="error"
              icon="tea"
              title="The collection is taking a tea break"
              actions={<button type="button" className="btn-primary" onClick={retrySpots}>Try again</button>}
            >
              We couldn’t reach the gems just now. Check your connection and try again.
              {import.meta.env.DEV && (
                <span className="state-message-hint">
                  Dev tip: is the API running? <code>npm run dev</code> in <code>server/</code>
                </span>
              )}
            </StateMessage>
          )}

          {status === 'ready' && spots.length === 0 && (
            <StateMessage
              icon="gem"
              title="No gems yet"
              actions={<button type="button" className="btn-primary" onClick={handleAddGemClick}>Share the first gem</button>}
            >
              The collection is waiting for its first find. Know a place the guidebooks missed?
            </StateMessage>
          )}

          {status === 'ready' && spots.length > 0 && visibleSpots.length === 0 && isSearching && (
            <StateMessage
              icon="key"
              title={`No gems match “${deferredQuery.trim()}”`}
              actions={(
                <>
                  <button type="button" className="btn-secondary" onClick={clearFilters}>Clear search</button>
                  <button type="button" className="btn-primary" onClick={handleAddGemClick}>Share a gem</button>
                </>
              )}
            >
              {activeVibe !== 'all'
                ? `Nothing in ${activeVibe} fits that search. Try fewer words, or look across every vibe.`
                : 'Try fewer or different words, like a neighbourhood, a dish or a vibe. Or share the place you had in mind.'}
            </StateMessage>
          )}

          {status === 'ready' && spots.length > 0 && visibleSpots.length === 0 && !isSearching && (
            <StateMessage
              icon="key"
              title={`No ${activeVibe} gems yet`}
              actions={(
                <>
                  <button type="button" className="btn-secondary" onClick={() => setActiveVibe('all')}>Show all gems</button>
                  <button type="button" className="btn-primary" onClick={handleAddGemClick}>Share one</button>
                </>
              )}
            >
              Nobody has shared a {activeVibe} spot so far. Be the first, or browse everything else.
            </StateMessage>
          )}

          {status === 'ready' && visibleSpots.length > 0 && view === 'grid' && (
            <SpotGrid spots={visibleSpots} {...cardHandlers} />
          )}

          {status === 'ready' && visibleSpots.length > 0 && view === 'map' && (
            <>
              <Suspense fallback={<div className="gem-map is-loading" aria-hidden="true" />}>
                <GemMap spots={visibleSpots} position={position} />
              </Suspense>
              {unmappedCount > 0 && (
                <p className="gem-map-note">
                  {unmappedCount === visibleSpots.length
                    ? 'None of these gems has a place on the map yet.'
                    : `${unmappedCount} ${unmappedCount === 1 ? 'gem has' : 'gems have'} no place on the map yet, so ${unmappedCount === 1 ? 'it isn’t' : 'they aren’t'} shown.`}
                  <button type="button" className="text-btn" onClick={() => handleViewChange('grid')}>Show as a grid</button>
                </p>
              )}
            </>
          )}
        </section>

        <VibeShowcase
          spots={spots}
          activeVibe={activeVibe}
          onSelectVibe={handleSelectVibe}
          showCounts={status === 'ready'}
        />
      </main>
      )}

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
