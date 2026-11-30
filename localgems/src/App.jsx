import { useCallback, useEffect, useState } from 'react'
import { fetchSpots, createSpot, toggleSpotFavourite, deleteSpot, rateSpot, clearSpotRating } from './data/api'
import { useTheme } from './hooks/useTheme'
import { useToasts } from './hooks/useToasts'
import { useAuth } from './hooks/useAuth'
import { useRoute, gemHref } from './hooks/useRoute'
import Navbar from './components/Navbar'
import FeaturedGem from './components/FeaturedGem'
import Pillars from './components/Pillars'
import VibeFilterBar from './components/VibeFilterBar'
import SpotGrid from './components/SpotGrid'
import VibeShowcase from './components/VibeShowcase'
import Footer from './components/Footer'
import AddGemForm from './components/AddGemForm'
import AuthModal from './components/AuthModal'
import ToastStack from './components/ToastStack'
import SpotPage from './components/SpotPage'
import AccountPage from './components/AccountPage'
import './App.css'
import './account.css'
import './ratings.css'
import './gem-page.css'

function App() {
  const [spots, setSpots] = useState([])
  const [activeVibe, setActiveVibe] = useState('all')
  const [isFormOpen, setIsFormOpen] = useState(false)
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

  const auth = useAuth({ onAccountChange: loadSpots })

  useEffect(() => {
    loadSpots()
  }, [loadSpots])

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
  const visibleSpots = activeVibe === 'all'
    ? spots
    : spots.filter((spot) => spot.vibe === activeVibe)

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
          related={relatedSpots}
          onToggleFavourite={handleToggleFavourite}
          onRate={handleRate}
          onClearRating={handleClearRating}
          onRemove={handleRemoveSpot}
          cardHandlers={cardHandlers}
        />
      ) : route.name === 'account' ? (
        <AccountPage
          user={auth.user}
          isAuthReady={auth.isReady}
          spots={spots}
          onSignIn={auth.openSignIn}
          onUserChange={handleUserChange}
          onAccountDeleted={handleAccountDeleted}
          onAddGem={handleAddGemClick}
          cardHandlers={cardHandlers}
        />
      ) : (
      <main>
        <FeaturedGem spot={featuredSpot} onOpenDetail={cardHandlers.onOpenDetail} />

        <Pillars />

        <section className="collection" id="collection">
          <p className="eyebrow">The collection</p>
          <h2 className="section-title">Discover Our Hidden Gems</h2>
          <VibeFilterBar activeVibe={activeVibe} onChangeVibe={setActiveVibe} />

          {status === 'error' && (
            <p className="empty-state">
              The collection is resting. Make sure the backend is running
              (<code>npm run dev</code> in <code>server/</code>).
            </p>
          )}

          {status === 'loading' && <p className="empty-state">Gathering the gems…</p>}

          {status === 'ready' && (
            <SpotGrid spots={visibleSpots} {...cardHandlers} />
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
        onAddSpot={handleAddSpot}
      />

      <AuthModal
        prompt={auth.prompt}
        onClose={auth.closePrompt}
        onLogin={handleLogin}
        onRegister={handleRegister}
      />

      <ToastStack toasts={toasts} />
    </div>
  )
}

export default App
