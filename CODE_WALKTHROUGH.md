# LocalGems — Code Walkthrough

A step-by-step explanation of everything built so far, matching the checklist in `NOTEBOOK.md`. Written so any teammate can read it and understand *why* each piece exists, not just what it does.

---

## Step 1 — Setup

**What we did**

```
npm create vite@latest localgems -- --template react
cd localgems
npm install
```

This scaffolds a React app powered by [Vite](https://vite.dev/), a fast dev server/bundler. `npm install` pulls in React, ReactDOM, and Vite's tooling into `node_modules`.

We then created three folders inside `src/`:

```
src/components/   → every UI component (SpotCard, SpotGrid, ...)
src/data/         → static/seed data (the spot list)
src/hooks/        → reusable logic (useFavourites)
```

This separation keeps "what things look like" (components), "what data looks like" (data), and "shared behavior" (hooks) from blurring together as the app grows.

We also ran `git init` in `web_project/` so the whole thing is version-controlled, and verified `npm run dev` boots a working dev server on `localhost:5173`.

---

## Step 2 — Data model & component map

Before writing any UI, we agreed on the **shape of the data** everything else depends on. This is the single most important design decision in a React app: get it wrong, and every component built on top has to be reworked.

### `src/data/spots.js`

```js
export const VIBES = ["chill", "foodie", "hidden", "outdoor", "cultural"];

export const spots = [
  {
    id: "1",
    name: "Cafe Lumiere",
    neighbourhood: "Old Medina",
    vibe: "chill",
    emoji: "☕",
    description: "A quiet courtyard cafe with mismatched armchairs and slow mint tea.",
    isFeatured: true,
  },
  // ...9 more
];
```

Each **spot** is a plain JS object with 7 fields. `VIBES` is a separate constant so the filter bar and the "add a gem" form can both loop over it instead of hard-coding the list twice (if we ever add a 6th vibe, we only change it here).

### `src/hooks/useFavourites.js` — the favourites decision

We decided favourites should **not** duplicate spot data — just store which spot `id`s are favourited:

```js
const STORAGE_KEY = "localgems-favourites";

function loadFavourites() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function useFavourites() {
  const [favourites, setFavourites] = useState(loadFavourites);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(favourites));
    } catch {
      // storage unavailable — favourites stay in-memory for this session
    }
  }, [favourites]);

  function toggleFavourite(id) {
    setFavourites((current) =>
      current.includes(id)
        ? current.filter((favId) => favId !== id)
        : [...current, id]
    );
  }

  return { favourites, toggleFavourite };
}
```

**Why a custom hook?** This is a *reusable piece of stateful logic* — it has its own `useState` and `useEffect`, bundled into one function any component can call with `const { favourites, toggleFavourite } = useFavourites()`. It's the same "localStorage read/write" pattern CS324 asks us to demonstrate, written once instead of copy-pasted.

- `useState(loadFavourites)` — the function form of `useState` runs `loadFavourites()` **once**, on first render, instead of on every render.
- `useEffect(..., [favourites])` — re-runs *only* when `favourites` changes, writing the new array back to `localStorage` automatically. We never call `localStorage.setItem` by hand elsewhere — it's centralized here.
- `toggleFavourite` uses the **functional update** form (`setFavourites(current => ...)`) so it always works off the latest state, not a stale closure.

### `src/components/PROPS.md`

Before writing component code, we wrote down the exact props each component expects — essentially a lightweight contract/interface, documented in plain text since this is plain JS (no TypeScript). This let the team agree on names like `onToggleFavourite` and `activeVibe` up front, so no two components invented different names for the same thing.

---

## Step 3 — The five features

### `SpotCard.jsx` — props & reuse (Feature 1)

```jsx
function SpotCard({ spot, isFavourite, onToggleFavourite }) {
  return (
    <article className="spot-card">
      <button
        className={`favourite-btn${isFavourite ? ' is-active' : ''}`}
        onClick={() => onToggleFavourite(spot.id)}
        aria-pressed={isFavourite}
      >
        {isFavourite ? '♥' : '♡'}
      </button>
      <div className="spot-card-emoji">{spot.emoji}</div>
      <h3>{spot.name}</h3>
      <p className="spot-card-neighbourhood">{spot.neighbourhood}</p>
      <span className={`vibe-tag vibe-${spot.vibe}`}>{spot.vibe}</span>
      <p className="spot-card-description">{spot.description}</p>
    </article>
  )
}
```

This component knows nothing about the whole app — it just receives a `spot` object and two values (`isFavourite`, `onToggleFavourite`) as **props**, and renders them. It doesn't fetch data or own any state; it's a "dumb"/presentational component. That's the "component reuse" concept: the exact same `SpotCard` function renders 10 different cards just by being called with 10 different `spot` props.

Note it never mutates `spot` or calls `setFavourites` itself — it calls `onToggleFavourite(spot.id)`, a function **passed down from the parent**. The actual state change happens higher up (in `App`). This is called "lifting state up."

### `SpotGrid.jsx` — mapping over data

```jsx
function SpotGrid({ spots, favourites, onToggleFavourite }) {
  if (spots.length === 0) {
    return <p className="empty-state">No spots match this vibe yet. Try another filter.</p>
  }

  return (
    <div className="spot-grid">
      {spots.map((spot) => (
        <SpotCard
          key={spot.id}
          spot={spot}
          isFavourite={favourites.includes(spot.id)}
          onToggleFavourite={onToggleFavourite}
        />
      ))}
    </div>
  )
}
```

`spots.map(...)` turns an array of data into an array of `<SpotCard>` elements — this is the standard React list-rendering pattern. The `key={spot.id}` prop isn't rendered on screen; React uses it internally to track which card is which across re-renders (e.g. when a filter removes some cards), instead of re-rendering everything from scratch.

The early `return` for an empty list is **conditional rendering**: the component renders completely different JSX depending on a condition.

### `VibeFilterBar.jsx` — state driving the UI (Feature 2)

```jsx
function VibeFilterBar({ activeVibe, onChangeVibe }) {
  const options = ['all', ...VIBES]

  return (
    <div className="vibe-filter-bar">
      {options.map((vibe) => (
        <button
          key={vibe}
          className={`filter-btn${activeVibe === vibe ? ' is-active' : ''}`}
          onClick={() => onChangeVibe(vibe)}
        >
          {vibe}
        </button>
      ))}
    </div>
  )
}
```

The filter bar doesn't hold its own state either — `activeVibe` is passed in, and clicking a button calls `onChangeVibe(vibe)`, which (in `App.jsx`) calls `setActiveVibe`. When that state changes, `App` re-renders and passes a new, filtered `spots` array down to `SpotGrid` — **no page reload**, just React re-rendering the parts that depend on that state.

### `AddGemForm.jsx` — controlled inputs & validation (Feature 3)

```jsx
function AddGemForm({ isOpen, onClose, onAddSpot }) {
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')

  if (!isOpen) return null   // conditional rendering of the whole modal

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (!form.name.trim() || !form.neighbourhood.trim() || !form.description.trim()) {
      setError('Please fill in name, neighbourhood and description.')
      return
    }
    onAddSpot({ id: crypto.randomUUID(), ...form, isFeatured: false })
    setForm(emptyForm)
    onClose()
  }

  return (/* modal JSX with <input value={form.name} onChange={handleChange} /> etc. */)
}
```

Every `<input>`/`<select>`/`<textarea>` has `value={form.fieldName}` and `onChange={handleChange}` — this is a **controlled component**: React state is the single source of truth for what's in the field, not the DOM itself. One generic `handleChange` handles every field by reading `event.target.name`, so we didn't need a separate handler per input.

`handleSubmit` does client-side validation (checks required fields are non-empty) before calling `onAddSpot(...)` — only if validation passes does the new spot get created and the modal close.

`if (!isOpen) return null` is the same conditional-rendering idea as the empty state in `SpotGrid`, applied to the whole modal overlay.

### `FeaturedGem.jsx` — same data, different presentation (Feature 5)

```jsx
function FeaturedGem({ spot }) {
  if (!spot) return null
  return (
    <section className="featured-gem">
      <span className="featured-label">Gem of the week</span>
      <div className="featured-content">
        <div className="featured-emoji">{spot.emoji}</div>
        <div>
          <h2>{spot.name}</h2>
          <p className="spot-card-neighbourhood">{spot.neighbourhood}</p>
          <p>{spot.description}</p>
        </div>
      </div>
    </section>
  )
}
```

This takes the *exact same* `Spot` shape as `SpotCard`, but renders it as a large hero block instead of a small card — proving the point that one data shape can drive multiple, differently-styled components.

### `App.jsx` — tying it all together

```jsx
function App() {
  const [spots, setSpots] = useState(seedSpots)
  const [activeVibe, setActiveVibe] = useState('all')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const { favourites, toggleFavourite } = useFavourites()

  const featuredSpot = spots.find((spot) => spot.isFeatured)
  const visibleSpots = activeVibe === 'all'
    ? spots
    : spots.filter((spot) => spot.vibe === activeVibe)

  function handleAddSpot(newSpot) {
    setSpots((current) => [...current, newSpot])
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>LocalGems</h1>
        <button onClick={() => setIsFormOpen(true)}>+ Add a gem</button>
      </header>
      <FeaturedGem spot={featuredSpot} />
      <VibeFilterBar activeVibe={activeVibe} onChangeVibe={setActiveVibe} />
      <SpotGrid spots={visibleSpots} favourites={favourites} onToggleFavourite={toggleFavourite} />
      <AddGemForm isOpen={isFormOpen} onClose={() => setIsFormOpen(false)} onAddSpot={handleAddSpot} />
    </div>
  )
}
```

`App` is the only component that owns real state (`spots`, `activeVibe`, `isFormOpen`, plus `favourites` via the hook). Everything else just receives props and calls callback functions — this is the "lifted state" pattern: state lives as high up the tree as it needs to, and flows *down* as props, while changes flow *up* as function calls.

- `spots.find(...)` picks the featured spot for `FeaturedGem`.
- `spots.filter(...)` derives `visibleSpots` from `spots` + `activeVibe` **on every render** — we don't store "filtered spots" as its own state, because it can always be recomputed from the two states we already have. (Storing it separately would risk the two getting out of sync.)
- `handleAddSpot` appends to `spots` using the spread operator (`[...current, newSpot]`) — React state should never be mutated directly (e.g. `spots.push(...)`), always replaced with a new array/object.

### `App.css`

Plain CSS, organized by component (`.spot-card`, `.vibe-filter-bar`, `.modal`, ...), using CSS custom properties (`--accent`, `--border`, etc.) at the top so the palette is defined once and reused everywhere.

---

## Verifying it works

```
npx vite build
```

ran cleanly (24 modules, no errors), confirming the whole component tree compiles and type-checks at the JSX level before we ever open a browser.

---

## Where we are vs. the notebook

Steps 1–3 of `NOTEBOOK.md` are complete: setup, data model, and all five core features are built and wired together. Next up is Step 4 (styling & polish — already partly done via `App.css`, but empty/loading states and micro-interactions remain) and Step 5 (testing & submission prep).
