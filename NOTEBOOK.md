# LocalGems — Build Notebook

CS324 · Group G3 · Cyrine Krichen · Imen Boukadida · Mohamed Garouachi · Youssef Ben Jemaa

> A React + Vite app for discovering hidden local spots (cafes, parks, rooftops, bookshops, street food) shared by the community. Started as a client-only prototype (`useState` + `localStorage`). Phase 2 made it full-stack: an Express + MongoDB API in `server/`, with accounts, ratings, comments, photos, feed and moderation. See the Phase 2 section at the end.

Check items off as you go by changing `[ ]` to `[x]`.

---

## 1. Setup

- [ done ] Create the repo, agree on a branch strategy (one branch per feature)
- [ done ] `npm create vite@latest localgems -- --template react`
- [ done ] Folder structure: `src/components`, `src/data`, `src/hooks` (later `src/routes`, and a separate `server/` folder for the API)
- [ done ] Basic `App.jsx` shell, confirm `npm run dev` works

---

## 2. Data model & component map

Everything revolves around one shape: the **spot** (the UI calls it a gem). Sketch the component tree before building, so nobody duplicates work.

```
App.jsx  (route table; holds the spots list, search / sort / vibe state, and the actions)
├─ useAuth()           who is signed in; requireAuth() opens the sign-in window
├─ HomePage            search, vibe filter, sort, grid or map
│   └─ SpotGrid → SpotCard (x N)
├─ GemRoute → SpotPage one gem: rating, comments, photo gallery, map
├─ ProfileRoute → ProfilePage
├─ FeedPage            gem and photo posts, likes, comment previews
├─ RequireAuth  → AccountPage
├─ RequireAdmin → ModerationPage
└─ AddGemForm (modal)  POST /api/spots, or PATCH /api/spots/:id when editing

App <──► src/data/api.js ──► Vite proxy (/api) ──► Express API (server/) ──► MongoDB
```

### Spot object

| field           | type    | notes                                                        |
| --------------- | ------- | ------------------------------------------------------------ |
| `id`            | string  | MongoDB ObjectId, as a string                                |
| `name`          | string  | spot name, max 80                                            |
| `neighbourhood` | string  | area / district, max 60                                      |
| `vibe`          | string  | chill · foodie · hidden · outdoor · cultural                 |
| `emoji`         | string  | visual tag on the card, used when there is no photo          |
| `description`   | string  | 1–2 sentence blurb, max 600                                  |
| `imageUrl`      | string  | cover: an outside link (seeded gems) or `/api/images/<id>`   |
| `isFeatured`    | boolean | drives Gem of the Week                                       |
| `location`      | GeoJSON | optional map pin (`{ lat, lng }` in the browser)             |
| `createdBy`     | ObjectId | who shared it; absent on the ten original gems             |

> `favourites` are stored on the user (`users.favourites`, an array of spot ids), so they follow the account to every device.

- [x] Write 8–10 sample spots as a seed array (now `server/seed.js`, run with `npm run seed`)
- [x] Decide the `favourites` shape (array of ids): now saved on the account in MongoDB
- [x] Agree on prop names/types for each component before coding

---

## 3. The five features

Straight from the proposal — each one maps to a CS324 concept to demonstrate.

| #   | Feature           | Concept           | Description                                                                |
| --- | ----------------- | ----------------- | -------------------------------------------------------------------------- |
| 1   | Spot Card Grid    | props, reuse      | SpotCard renders name, neighbourhood, vibe, emoji & description from props |
| 2   | Vibe Filter Bar   | `useState`        | active filter in state; grid re-renders without a page reload              |
| 3   | Add a Gem Form    | controlled inputs | modal, required-field validation, conditional rendering of the overlay     |
| 4   | Favourites System | API + MongoDB     | heart icon toggles a spot id on the signed-in account, state lifted to App |
| 5   | Gem of the Week   | composition       | FeaturedGem reuses the same spot data in a bigger hero layout              |

- [x] Build **SpotCard** + **SpotGrid** rendering the seed data
- [x] Build **VibeFilterBar**, wire filter state to the grid
- [x] Build **AddGemForm** modal with required-field validation (the server checks again)
- [x] Wire form submit to the API (`POST /api/spots`), then add the saved gem to state
- [x] Heart icon + favourites, saved on the account (`PATCH /api/spots/:id/favourite`)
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
- [ ] Test persistence after a restart (API and MongoDB). Replaces the old localStorage check
- [x] Clean up console warnings, unused code, dead props
- [x] Write the README (setup steps, concepts demonstrated): root `README.md`

---

## 6. Phase 2 (full-stack)

What was added on top of the client-only prototype.

- [x] Express API in `server/`, with routes for accounts, gems, ratings, comments, photos, feed, reports and moderation
- [x] MongoDB (native driver): 8 collections with indexes, described in `docs/entity-diagram.md`
- [x] Accounts: register and login with bcrypt, session in an httpOnly cookie (a signed JWT); one device at a time
- [x] Roles: moderators, granted with `npm run make-admin <username>`; admin-only routes
- [x] Ratings (1–5 stars, live average), comments (one level of replies, likes, edit, delete) and favourites
- [x] Feed of new gems and photos, with likes and comment previews
- [x] Photo galleries: visitors add photos, the gem's author picks the cover
- [x] Maps: Leaflet, gem pins stored as GeoJSON, "Nearest to me" sort
- [x] Moderation: report queue, dismiss or remove, with the same cascade as deleting
- [x] React Router (HashRouter), protected routes (`RequireAuth`, `RequireAdmin`), 404 page
- [x] Schema validation: MongoDB `$jsonSchema` validators plus route checks, sharing the limits in `server/validation.js`
- [x] Password reset by emailed link; account settings (profile, email, password, delete account)
- [x] Security: helmet, CORS allow-list, same-site check on changes, rate limits, body size limits
