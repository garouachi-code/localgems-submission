# LocalGems

CS324 · MedTech (Mediterranean Institute of Technology) · Team: Youssef Ben Jemaa, Mohamed Garouachi, Imen Boukadida, Cyrine Krichen

LocalGems is a community-curated guide to hidden local spots (cafes, parks, rooftop terraces, bookshops, street food stalls). Instead of the listings tourist apps surface, the gems are shared by the people who know them. Visitors browse and search the collection on a grid or a map, rate gems, comment and add photos. Signed-in members share their own gems and save favourites, and moderators review reports.

## Features

- **Discover:** search that ignores case and accents, a vibe filter (chill, foodie, hidden, outdoor, cultural), and sorting (top rated, newest, most discussed, A–Z, nearest to me; "nearest" asks for your location when chosen).
- **Grid or map view** (OpenStreetMap through Leaflet).
- **Gem pages:** details, address, hours, menu, notes, directions, and "more like this".
- **Share a gem** with a map pin and a photo. Its author can edit or remove it; moderators can too.
- **Ratings** (1–5 stars, shown as an average) and **favourites**, saved per account.
- **Photo galleries:** visitors add captioned photos, and the gem's author chooses the cover.
- **Comments:** one level of replies, likes, edits and deletes.
- **Feed** of new gems and photos, with likes and comment previews.
- **Public profiles** for every member.
- **Account:** display name, username, bio, location, avatar, email and password changes, sign out everywhere, account deletion, and password reset by emailed link.
- **Reports and moderation:** report a gem, comment or photo. Moderators (granted with `npm run make-admin`) dismiss or remove reported items.
- Light and dark themes.

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend (`localgems/`) | React 19, Vite 8, react-router 7 (HashRouter), Leaflet 1.9, plain CSS, oxlint |
| API (`server/`) | Node.js (ES modules), Express 4, MongoDB native driver 6, bcryptjs, jsonwebtoken (session cookie), helmet, cors, cookie-parser, express-rate-limit, nodemailer, dotenv |
| Database | MongoDB, database `localgems`, 8 collections (see `docs/entity-diagram.md`) |

## Project structure

```
./                              repository root
├── README.md                   this file
├── NOTEBOOK.md                 build notebook: the checklist and phases
├── CODE_WALKTHROUGH.md         step-by-step explanation of the code
├── docs/
│   └── entity-diagram.md       MongoDB collections, fields and indexes
├── localgems/                  frontend (Vite + React)
│   ├── vite.config.js          dev server; proxies /api to http://localhost:4000
│   └── src/
│       ├── main.jsx            entry point; wraps the app in HashRouter
│       ├── App.jsx             route table and app-wide state
│       ├── components/         pages and UI pieces (SpotPage, FeedPage, AccountPage, …)
│       ├── routes/             paths.js, ProtectedRoute.jsx (route guards), route wrappers
│       ├── hooks/              useAuth, useTheme, usePosition, useToasts
│       ├── data/               api.js (every request to the API), search, map, photo and shared constants
│       └── *.css               styles, one file per feature
└── server/                     API (Express + MongoDB)
    ├── index.js               middleware order and route mounts
    ├── db.js                   connects to MongoDB and creates indexes
    ├── schemas.js              MongoDB $jsonSchema validators, one per collection
    ├── validation.js           limits and rules shared by the routes and schemas
    ├── auth.js                 sessions, loadUser, requireAuth, requireAdmin
    ├── security.js             CORS, same-site check for changes, rate limits
    ├── utils.js                id parsing, public author data, batched lookups
    ├── removal.js              what is deleted along with a gem, comment or photo
    ├── mailer.js               SMTP email, or console output in development
    ├── seed.js                 the ten original gems (npm run seed)
    ├── make-admin.js           grant or revoke moderator (npm run make-admin)
    └── routes/                 auth, passwordReset, account, users, spots, photos, images, comments, feed, reports
```

## Prerequisites

- **Node.js 20.19 or newer** (or 22.12 or newer). Vite 8 requires it.
- **npm**.
- **MongoDB**: either a local server (for example `mongodb://localhost:27017`) or a MongoDB Atlas cluster (`mongodb+srv://…`).

## Setup

Run these from the repository root (the folder that contains `server/` and `localgems/`).

```bash
# 1. Configure the API
cd server
cp .env.example .env
```

Edit `server/.env`:

- `MONGODB_URI`: your local or Atlas connection string. The database is always named `localgems`, whatever the URI says.
- `JWT_SECRET`: a long random string. Generate one with:

  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```

  The server refuses to start if `JWT_SECRET` is missing or still `change-me`.

```bash
# 2. Install the API and load the sample gems
npm install
npm run seed              # adds the ten original gems if none exist; otherwise repairs them
npm run seed -- --reset   # optional: removes the seeded gems and inserts them fresh

# 3. Start the API on http://localhost:4000
npm run dev

# 4. In a second terminal, install and start the frontend
cd ../localgems
npm install
npm run dev               # http://localhost:5173
```

Open <http://localhost:5173>.

To give an account moderator rights (register the account first):

```bash
cd server
npm run make-admin <username>                  # grant
npm run make-admin <username> -- --remove      # take it away
```

Other scripts: in `server/`, `npm start` runs the API without the file watcher used by `npm run dev`. In `localgems/`, `npm run build`, `npm run preview` and `npm run lint` build, preview and lint the frontend.

### Environment variables (`server/.env`)

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string (required) |
| `JWT_SECRET` | Signs session tokens (required; must not be `change-me`) |
| `PORT` | API port, default `4000`. The Vite proxy expects `4000`. |
| `NODE_ENV=production` | Turns on HTTPS-only cookies, named `__Host-lg_session` |
| `ALLOWED_ORIGINS` | Comma-separated sites allowed to call the API from a browser. Default `http://localhost:5173,http://127.0.0.1:5173` |
| `TRUST_PROXY` | Set to `1` behind a hosting proxy, so rate limits see real visitor IPs |
| `APP_URL` | Address used in password-reset links. Default `http://localhost:5173` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Email sending. Without `SMTP_HOST`, emails are printed in the API console in development |

## Frontend routes

The app uses a HashRouter, so every address starts with `#`, for example `http://localhost:5173/#/gem/<id>`.

| Route | Page | Access |
| --- | --- | --- |
| `/` | Home: discover, collection, vibes | Public |
| `/gem/:id` | One gem | Public |
| `/u/:username` | Public profile | Public |
| `/feed` | Feed | Public (liking needs sign-in) |
| `/reset-password?token=…` | Choose a new password (link from the email) | Public, valid link only |
| `/account` | Your account | **Signed in** (`RequireAuth`) |
| `/moderation` | Report queue | **Moderators** (`RequireAdmin`) |
| anything else | Not found | Public |

Signed-out visitors who open `/account` or `/moderation` go home and are asked to sign in. Signed-in members who open `/moderation` go home with a notice.

## API endpoints

All paths are under `/api`. "Signed in" means a valid session cookie. The server checks every request again, so the route guards above only decide what the browser shows.

**Auth (`/api/auth`)**

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Create an account and sign in |
| POST | `/auth/login` | Public | Sign in with email or username and password |
| POST | `/auth/logout` | Public | End this session (revokes the token if signed in) |
| POST | `/auth/logout-all` | Signed in | End every session of the account |
| GET | `/auth/me` | Public | The signed-in user, or `null` |
| POST | `/auth/forgot-password` | Public | Email a reset link (same answer whether or not the email exists) |
| POST | `/auth/reset-password/check` | Public | Check that a reset token is still valid |
| POST | `/auth/reset-password` | Public (valid token) | Set a new password and sign in |

**Account (`/api/account`, all signed in)**

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| PATCH | `/account/profile` | Signed in | Change display name, username, bio, location or avatar |
| PATCH | `/account/email` | Signed in + current password | Change email |
| PATCH | `/account/password` | Signed in + current password | Change password; signs out other devices |
| DELETE | `/account` | Signed in + password | Delete the account and the content it owns |

**Users**

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/users/:username` | Public | Public profile, stats and recent comments |

**Gems (`/api/spots`)**

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/spots` | Public | List every gem (shaped for the signed-in viewer) |
| GET | `/spots/near?lat=&lng=&km=` | Public | Up to 20 gems nearest a point, with `distanceMeters` (`$geoNear` on the 2dsphere index) |
| GET | `/spots/:id` | Public | One gem |
| POST | `/spots` | Signed in | Share a gem (optional photo, rating and map pin) |
| PATCH | `/spots/:id` | Author or moderator | Edit a gem (partial update) |
| DELETE | `/spots/:id` | Author or moderator | Remove a gem and what belongs to it |
| PUT | `/spots/:id/rating` | Signed in | Give or change your rating (1–5) |
| DELETE | `/spots/:id/rating` | Signed in | Remove your rating |
| PATCH | `/spots/:id/favourite` | Signed in | Save or unsave the gem |

**Photos and images (`/api`)**

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/spots/:id/photos` | Public | A gem's gallery, cover first |
| POST | `/spots/:id/photos` | Signed in | Add a photo with a caption |
| PUT | `/spots/:id/cover` | Author or moderator | Choose a gallery photo as the cover |
| DELETE | `/photos/:id` | Photo's uploader, gem's author or moderator | Remove a photo |
| GET | `/images/:id` | Public | The photo bytes (`/api/images/:id`) |

**Comments (`/api`)**

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/spots/:id/comments` | Public | Comment threads on a gem |
| POST | `/spots/:id/comments` | Signed in | Comment, or reply with `parentId` |
| PATCH | `/comments/:id` | Comment's author | Edit a comment |
| DELETE | `/comments/:id` | Comment's author, gem's author or moderator | Delete a comment and its replies |
| POST | `/comments/:id/like` | Signed in | Like or unlike a comment |

**Feed and likes (`/api`)**

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/feed` | Public | A page of posts (`?before=<id>&limit=`) |
| PUT | `/likes/:type/:id` | Signed in | Like a post (`type` is `spot` or `photo`) |
| DELETE | `/likes/:type/:id` | Signed in | Take the like back |

**Reports (`/api/reports`)**

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/reports` | Signed in | Report a gem, comment or photo |
| GET | `/reports` | Moderator | The open report queue |
| POST | `/reports/resolve` | Moderator | Dismiss the reports, or remove the content |

Unknown paths get a JSON `404`.

## Security

- **Passwords** are hashed with bcrypt (cost 12). Login gives the same error for an unknown email and a wrong password, and always runs a bcrypt comparison, so response times do not reveal which accounts exist.
- **Sessions** are JWTs (HS256) in an `httpOnly`, `SameSite=Strict` cookie. The cookie expires after 7 days without a visit, is renewed while you use the site, and needs a fresh sign-in after 30 days.
- **One device at a time:** each token carries the account's `sessionVersion`. Signing in, changing the password, resetting it or signing out everywhere increases that number, which makes older tokens stop working.
- **Cross-site request forgery:** every change (POST, PUT, PATCH, DELETE) under `/api` must come from our own pages, checked with the `Sec-Fetch-Site` and `Origin` headers. CORS only allows the sites in `ALLOWED_ORIGINS`.
- **Headers:** helmet sets the standard security headers on every response.
- **Rate limits** (in memory, so a restart clears them): 10 failed sign-ins per 15 minutes per IP address, 20 failed sign-ins per hour per account, 5 new accounts per hour per IP address, 5 reset requests per 15 minutes per IP address, 3 reset emails per hour per address, 15 reset-link uses per 15 minutes, 10 current-password checks per 15 minutes (email, password and account deletion), 20 gems per hour, 30 photos per hour, 20 reports per hour, and 150 other changes per 10 minutes, all per IP address.
- **Body size limits:** 300 KB for JSON in general, 1.6 MB for gem and photo uploads.
- **Validation** runs twice: the routes give a clear message, and MongoDB's `$jsonSchema` validators (`server/schemas.js`) refuse bad documents.
- **Password reset:** the link contains a 32-byte random token. Only its SHA-256 hash is stored, the link works once and expires after 60 minutes, and the link points at `APP_URL`, never at the request's host.
- **Photos** must start with the bytes of the image type they claim to be, and are served with `X-Content-Type-Options: nosniff`.

The full data model, with each collection's fields and indexes, is in [`docs/entity-diagram.md`](docs/entity-diagram.md).

## Demo tips

- **Registration is limited to 5 new accounts per hour per IP address.** The limit is kept in memory, so restarting the API (`npm run dev` in `server/`) resets it.
- **One device per account.** Signing in on a second device signs out the first one.
- **Internet access is needed** for the map tiles (OpenStreetMap), the fonts (Google Fonts) and the seeded gems' photos (Unsplash).
- **Password-reset emails** are printed in the API console in development when `SMTP_HOST` is not set, so you can click the link there.
- **Ports:** the Vite proxy sends `/api` to port 4000, so the API must run there (or `vite.config.js` must change). Reset links point at `APP_URL`, which defaults to `http://localhost:5173`, so keep the frontend on 5173 for those links to work.
- **DNS:** `server/db.js` sends all DNS lookups to 8.8.8.8 and 1.1.1.1, which `mongodb+srv` connection strings need on some networks. If your network blocks those servers, change that line.

## Team

| Name |
| --- |
| Youssef Ben Jemaa |
| Mohamed Garouachi |
| Imen Boukadida |
| Cyrine Krichen |
