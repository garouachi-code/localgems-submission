# LocalGems

CS324 · Group G3 — Cyrine Krichen, Imen Boukadida, Mohamed Garouachi, Youssef Ben Jemaa

A single-page React app for discovering hidden local spots — cafes, parks, rooftop terraces, bookshops, and street food stalls — shared by the community rather than surfaced by tourist apps.

## Setup

Requires Node.js (v18+ recommended).

```
cd localgems
npm install
npm run dev
```

Then open `http://localhost:5173`.

To build a production bundle:

```
npm run build
```

## Features

| Feature | What it does |
|---|---|
| Spot Card Grid | Renders every spot as a `SpotCard`, built from shared data via props |
| Vibe Filter Bar | Filters the grid by vibe (chill, foodie, hidden, outdoor, cultural) with no page reload |
| Add a Gem Form | Modal form with controlled inputs and required-field validation for submitting new spots |
| Favourites System | Heart icon saves a spot to a favourites list, persisted in `localStorage` |
| Gem of the Week | A featured spot highlighted in a larger hero component |
| Remove a Spot | ✕ button on each card deletes it from the grid and cleans it out of favourites |

## Concepts demonstrated (CS324)

- **Component architecture** — `App` owns state; `SpotCard`, `SpotGrid`, `VibeFilterBar`, `AddGemForm`, and `FeaturedGem` are presentational components driven entirely by props.
- **Props & component reuse** — the same `SpotCard` renders every spot; the same `Spot` data shape drives both `SpotCard` and `FeaturedGem`.
- **State with `useState`** — active vibe filter, the spot list, and modal open/closed state.
- **Event handling & controlled components** — all form inputs in `AddGemForm` are controlled, with one shared `handleChange`.
- **Conditional rendering** — the empty state in `SpotGrid`, and the modal overlay in `AddGemForm`.
- **Browser storage** — favourites are read from and written to `localStorage` via the `useFavourites` custom hook, so they persist across page refreshes.

## Project structure

```
src/
  components/   UI components (SpotCard, SpotGrid, VibeFilterBar, AddGemForm, FeaturedGem)
  data/         seed spot data (spots.js)
  hooks/        useFavourites.js — localStorage-backed favourites state
```

See `../NOTEBOOK.md` for the build roadmap and `../CODE_WALKTHROUGH.md` for a line-by-line explanation of the code.
