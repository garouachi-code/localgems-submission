# LocalGems — Code Walkthrough

A step-by-step explanation of everything built so far, matching the checklist in `NOTEBOOK.md`. Written so any teammate can read it and understand *why* each piece exists, not just what it does.

> **Read this first:** Steps 1–3 describe the original client-only prototype. They use `localStorage`, `src/hooks/useFavourites.js`, a seed array in `src/data/spots.js`, and an `App.jsx` that held all the data. None of that exists in this form any more: the data now lives in MongoDB behind the Express API in `server/`. For how the app works today, see [Full-stack architecture (current)](#full-stack-architecture-current) at the end of this file.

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

---

## Full-stack architecture (current)

The repository has two apps: `localgems/` (React frontend) and `server/` (Express API with MongoDB). In development, Vite serves the frontend on `http://localhost:5173` and proxies `/api` to the API on `http://localhost:4000` (`localgems/vite.config.js`), so the browser sees one origin and the session cookie travels with every request.

### Request flow

```
React component              e.g. SpotPage, AddGemForm, FeedPage
  → src/data/api.js          fetch('/api/…') with a JSON body; handle() turns a
                             non-2xx answer into an Error carrying .status
  → Vite proxy               '/api' → http://localhost:4000
  → server/index.js          middleware, in this order:
      1. helmet              security headers on every response
      2. cors(corsOptions)   only allowed sites may read the answers
      3. sameOriginWrites    on /api: changes must come from our own pages (CSRF);
         writeLimiter        and at most 150 changes per 10 minutes per IP
      4. per-route limiters  login, register, new gems, photos, reports, reset, password checks
      5. express.json        1.6 MB for POST/PATCH of a gem and POST of a photo; 300 KB otherwise
      6. cookieParser()
      7. accountLoginLimiter, forgotPasswordEmailLimiter   (they need the parsed body)
      8. loadUser            sets req.user from the session cookie, or null; never rejects
  → server/routes/*.js       e.g. spots.js; requireAuth / requireAdmin, then the handler
  → MongoDB                  collections from server/db.js; list answers use batched $in lookups
  → JSON back to the browser
  → on error: the last middleware answers JSON (400 malformed body, 413 too large, 500 otherwise)
```

Routes are mounted in `server/index.js`: `/api/auth` (login, register, sessions and password reset), `/api/account`, `/api/users`, `/api/spots`, `/api/images`, `/api/reports`, and `/api` for the feed, likes, photos and comments. The full endpoint list is in the root `README.md`.

### Auth flow

1. **Register** (`POST /api/auth/register`): the username, email, password (at least 8 characters) and display name are checked. The password is hashed with bcrypt (cost 12), the user is inserted with `sessionVersion: 0`, a session is started, and the answer is the public user. The hash is never sent.
2. **Login** (`POST /api/auth/login`): the identifier is matched against the email (if it contains `@`) or the username. bcrypt compares the password; when no account matches, it compares against a dummy hash so the response time does not reveal the account. On success `sessionVersion` goes up by one, which signs out any other device, and a new session starts.
3. **The session cookie** is named `lg_session` in development and `__Host-lg_session` when `NODE_ENV=production`. It is `httpOnly` and `SameSite=Strict` (and `Secure` in production). It holds a JWT signed with HS256: `sub` (user id), `v` (session version), `at` (when they signed in). It lasts 7 days without a visit.
4. **Every request** goes through `loadUser`. It verifies the JWT (HS256 only), rejects tokens more than 30 days after sign-in, loads the user, and accepts the token only if `sessionVersion` still matches. Otherwise it clears the cookie and leaves `req.user` as `null`. Tokens older than 24 hours are re-issued, which is how active visitors stay signed in.
5. **Guards** (`server/auth.js`): `requireAuth` answers `401` when nobody is signed in. `requireAdmin` answers `401` when signed out and `403` when the account is not a moderator. Routes use them directly, for example `router.post('/', requireAuth, …)` in `spots.js`, `router.use(requireAuth)` for all of `/api/account`, and `requireAdmin` on the report queue. Some routes check ownership inside the handler: only the author or a moderator can edit a gem.
6. **The browser side**: `hooks/useAuth.js` calls `GET /api/auth/me` on load and reports `isReady` once it has an answer. It also checks again when the tab regains focus, so a sign-in on another device is noticed. `withSession` in `App.jsx` handles a `401` in the middle of an action: it reopens the sign-in window and retries the action after signing in.

### Routing

- **`main.jsx`** wraps `<App />` in a `HashRouter`, so addresses look like `#/gem/<id>`. A static host needs no rewrite rules, and the password-reset link works the same way.
- **`App.jsx`** holds the `<Routes>` table. `/` (home), `/feed`, `/reset-password`, `/gem/:id` and `/u/:username` are public. `/account` sits inside a `RequireAuth` layout route, `/moderation` inside `RequireAdmin`, and `*` shows the 404 page.
- **`routes/ProtectedRoute.jsx`** holds the guards. While `isReady` is false it shows a skeleton. A signed-out visitor is sent to `/` with `state.signIn`, so `App` opens the sign-in window and returns them to the page afterwards. A member who is not a moderator is sent to `/` with a `notice`, which shows as a toast.
- **`routes/paths.js`** builds the addresses. Section links such as "Browse the gems" pass the section in the location state (`homeSection`), because a hash like `#collection` would be read as a route. `ScrollManager` scrolls to it.
- **Dynamic routes**: `GemRoute` finds the gem by id in the list `App` already loaded, and `ProfileRoute` lower-cases the username, since usernames are stored in lower case.
