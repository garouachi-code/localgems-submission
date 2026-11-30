# LocalGems — Build Notebook

CS324 · Group G3 · Cyrine Krichen · Imen Boukadida · Mohamed Garouachi · Youssef Ben Jemaa

> A React + Vite app for discovering hidden local spots (cafes, parks, rooftops, bookshops, street food) shared by the community. Fully client-side: `useState` for state, `localStorage` for persistence.

Check items off as you go by changing `[ ]` to `[x]`.

---

## 1. Setup

- [ done ] Create the repo, agree on a branch strategy (one branch per feature)
- [ done ] `npm create vite@latest localgems -- --template react`
- [ done ] Folder structure: `src/components`, `src/data`, `src/hooks`
- [ done ] Basic `App.jsx` shell, confirm `npm run dev` works

---

## 2. Data model & component map

Everything revolves around one shape: the **spot**. Sketch the component tree before building, so nobody duplicates work.

```
App.jsx  (holds spots, favourites, filter state)
├─ FeaturedGem        — gem of the week
├─ VibeFilterBar       — All / Chill / Foodie / Hidden / Outdoor / Cultural
├─ SpotGrid
│   └─ SpotCard (x N)  — receives spot as props
│         └─ onToggleFavourite(id) ──► App
└─ AddGemForm (modal)
      └─ onAddSpot(newSpot) ──► App

App <──read/write──► localStorage (spots + favourites)
```

### Spot object

| field           | type    | notes                                        |
| --------------- | ------- | -------------------------------------------- |
| `id`            | string  | unique, e.g. `crypto.randomUUID()`           |
| `name`          | string  | spot name                                    |
| `neighbourhood` | string  | area / district                              |
| `vibe`          | string  | chill · foodie · hidden · outdoor · cultural |
| `emoji`         | string  | visual tag on the card                       |
| `description`   | string  | 1–2 sentence blurb                           |
| `isFeatured`    | boolean | drives Gem of the Week                       |

> `favourites` is stored separately — just an array of spot ids in localStorage, not duplicated spot objects.

- [x] Write 8–10 sample spots as a seed array in `src/data/spots.js`
- [x] Decide the `favourites` shape (array of ids) in localStorage
- [x] Agree on prop names/types for each component before coding  

---

## 3. The five features

Straight from the proposal — each one maps to a CS324 concept to demonstrate.

| #   | Feature           | Concept           | Description                                                                |
| --- | ----------------- | ----------------- | -------------------------------------------------------------------------- |
| 1   | Spot Card Grid    | props, reuse      | SpotCard renders name, neighbourhood, vibe, emoji & description from props |
| 2   | Vibe Filter Bar   | `useState`        | active filter in state; grid re-renders without a page reload              |
| 3   | Add a Gem Form    | controlled inputs | modal, required-field validation, conditional rendering of the overlay     |
| 4   | Favourites System | localStorage      | heart icon toggles an id, persisted, state lifted to App                   |
| 5   | Gem of the Week   | composition       | FeaturedGem reuses the same spot data in a bigger hero layout              |

- [x] Build **SpotCard** + **SpotGrid** rendering the seed data
- [x] Build **VibeFilterBar**, wire filter state to the grid
- [x] Build **AddGemForm** modal with required-field validation
- [x] Wire form submit to append new spots to state + localStorage
- [x] Heart icon + favourites state, lifted to App, persisted
- [x] Build **FeaturedGem** hero component

---

## 4. Styling & polish

- [x] Pick a palette/type scale, apply consistently
- [x] Responsive grid (stacks to 1 column on mobile)
- [x] Empty/loading states (e.g. "no spots match this vibe")
- [x] Micro-interactions: hover states, heart animation, modal transitions

---

## 5. Testing & submission

- [x] Manually test each feature against the proposal's description
- [x] Test localStorage persistence (refresh, close/reopen tab)
- [x] Clean up console warnings, unused code, dead props
- [x] Write the README (setup steps, concepts demonstrated)

