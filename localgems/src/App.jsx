import { useEffect, useState } from 'react'
import { fetchSpots, createSpot, toggleSpotFavourite, deleteSpot } from './data/api'
import { useTheme } from './hooks/useTheme'
import { useToasts } from './hooks/useToasts'
import Navbar from './components/Navbar'
import FeaturedGem from './components/FeaturedGem'
import SpotGrid from './components/SpotGrid'
import AddGemForm from './components/AddGemForm'
import ToastStack from './components/ToastStack'
import SpotDetail from './components/SpotDetail'
import './App.css'

function App() {
  const [spots, setSpots] = useState([])
  const [activeVibe, setActiveVibe] = useState('all')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [detailSpotId, setDetailSpotId] = useState(null)
  const [status, setStatus] = useState('loading') // 'loading' | 'ready' | 'error'
  const { theme, toggleTheme } = useTheme()
  const { toasts, showToast } = useToasts()

  useEffect(() => {
    fetchSpots()
      .then((data) => {
        setSpots(data)
        setStatus('ready')
      })
      .catch(() => setStatus('error'))
  }, [])

  const featuredSpot = spots.find((spot) => spot.isFeatured)
  const detailSpot = spots.find((spot) => spot.id === detailSpotId) ?? null
  const visibleSpots = activeVibe === 'all'
    ? spots
    : spots.filter((spot) => spot.vibe === activeVibe)

  async function handleAddSpot(newSpot) {
    const saved = await createSpot(newSpot)
    setSpots((current) => [...current, saved])
    showToast('Gem added!')
  }

  async function handleToggleFavourite(id) {
    const updated = await toggleSpotFavourite(id)
    setSpots((current) => current.map((spot) => (spot.id === id ? updated : spot)))
    showToast(updated.isFavourite ? 'Added to favourites' : 'Removed from favourites')
  }

  async function handleRemoveSpot(id) {
    await deleteSpot(id)
    setSpots((current) => current.filter((spot) => spot.id !== id))
    setDetailSpotId((current) => (current === id ? null : current))
    showToast('Removed')
  }

  return (
    <>
      <Navbar
        activeVibe={activeVibe}
        onChangeVibe={setActiveVibe}
        onAddGemClick={() => setIsFormOpen(true)}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      <div className="app">
        <header className="app-header">
          <p>Hidden spots, shared by the people who actually go there.</p>
        </header>

        {status === 'error' && (
          <p className="empty-state">
            Couldn't reach the server. Make sure the backend is running (<code>npm run dev</code> in <code>server/</code>).
          </p>
        )}

        {status === 'loading' && <p className="empty-state">Loading spots…</p>}

        {status === 'ready' && (
          <>
            <FeaturedGem spot={featuredSpot} />

            <SpotGrid
              spots={visibleSpots}
              onToggleFavourite={handleToggleFavourite}
              onRemoveSpot={handleRemoveSpot}
              onOpenDetail={(spot) => setDetailSpotId(spot.id)}
            />
          </>
        )}

        <AddGemForm
          isOpen={isFormOpen}
          onClose={() => setIsFormOpen(false)}
          onAddSpot={handleAddSpot}
        />

        <SpotDetail
          spot={detailSpot}
          isFavourite={detailSpot?.isFavourite ?? false}
          onClose={() => setDetailSpotId(null)}
          onToggleFavourite={handleToggleFavourite}
        />
      </div>
      <ToastStack toasts={toasts} />
    </>
  )
}

export default App
