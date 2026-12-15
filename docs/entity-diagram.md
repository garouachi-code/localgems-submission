# LocalGems: data model

MongoDB, database `localgems`, 8 collections. We use the native driver, not Mongoose, so the schema is defined in two places that share the same limits (`server/validation.js`):

- **`server/schemas.js`** holds a `$jsonSchema` validator per collection. It is applied at every start-up (`collMod`, or `createCollection` when the collection doesn't exist yet), with `validationLevel: "moderate"` and `validationAction: "error"`. MongoDB itself refuses a document with a missing required field, a wrong type, a `vibe` outside the list, or `stars` outside 1–5.
- **The routes** check every request first, so a person gets a clear 400 message. The database validator is the safety net underneath.

Relationships are stored as `ObjectId` references (no joins in the schema). The API resolves them with one batched `$in` query per page, never one query per item (`server/utils.js`: `findByIds`, `authorsByIds`).

## Entity diagram

```mermaid
erDiagram
    USERS {
        ObjectId _id PK
        string username UK "3-20 chars a-z 0-9 _, lowercase"
        string email UK "lowercase"
        string displayName "max 40"
        string passwordHash "bcrypt, never sent to the browser"
        string bio "max 160"
        string location "free text, max 60"
        string avatar "small data URL or null"
        ObjectId_array favourites FK "spots._id"
        int sessionVersion "bumped to revoke old tokens"
        string role "'admin' or absent"
        Date createdAt
        Date updatedAt
    }
    SPOTS {
        ObjectId _id PK
        string name "max 80, required"
        string neighbourhood "max 60, required"
        string vibe "chill | foodie | hidden | outdoor | cultural"
        string emoji "max 16"
        string description "max 600, required"
        string address "max 160"
        string notes "max 500"
        string hours "max 120"
        string_array menu "max 30 lines of 100"
        string imageUrl "'' or /api/images/id or outside link"
        GeoJSON_Point location "optional, 2dsphere"
        bool isFeatured
        ObjectId createdBy FK "users._id, absent on seeded gems"
        Date createdAt
        Date editedAt
    }
    RATINGS {
        ObjectId _id PK
        ObjectId spotId FK "spots._id"
        ObjectId userId FK "users._id"
        int stars "1-5, whole"
        Date createdAt
        Date updatedAt
    }
    COMMENTS {
        ObjectId _id PK
        ObjectId spotId FK "spots._id"
        ObjectId userId FK "users._id"
        string text "1-500"
        ObjectId parentId FK "comments._id or null"
        ObjectId_array likes FK "users._id"
        Date createdAt
        Date editedAt
    }
    IMAGES {
        ObjectId _id PK
        ObjectId spotId FK "spots._id"
        Binary data "image bytes"
        string contentType "image/jpeg | png | webp"
        int size "bytes"
        string caption "max 140"
        ObjectId createdBy FK "users._id"
        Date createdAt
    }
    LIKES {
        ObjectId _id PK
        string targetType "spot | photo"
        ObjectId targetId FK "spots._id or images._id"
        ObjectId userId FK "users._id"
        Date createdAt
    }
    REPORTS {
        ObjectId _id PK
        string targetType "spot | comment | photo"
        ObjectId targetId FK "spots, comments or images _id"
        ObjectId reporterId FK "users._id"
        string reason "per-type list"
        string details "max 300"
        string status "open | dismissed"
        Date createdAt
        Date resolvedAt
        ObjectId resolvedBy FK "users._id (moderator)"
    }
    PASSWORD_RESETS {
        ObjectId _id PK
        ObjectId userId FK "users._id"
        string tokenHash UK "SHA-256 of the emailed token"
        Date expiresAt "TTL"
        Date createdAt
    }

    USERS |o--o{ SPOTS : "shares (createdBy)"
    USERS }o--o{ SPOTS : "saves (favourites[])"
    USERS ||--o{ RATINGS : gives
    SPOTS ||--o{ RATINGS : receives
    USERS ||--o{ COMMENTS : writes
    SPOTS ||--o{ COMMENTS : has
    COMMENTS |o--o{ COMMENTS : "replies (parentId)"
    USERS }o--o{ COMMENTS : "likes (likes[])"
    SPOTS ||--o{ IMAGES : "gallery (spotId)"
    SPOTS |o--o| IMAGES : "cover (imageUrl)"
    USERS ||--o{ IMAGES : uploads
    USERS ||--o{ LIKES : gives
    SPOTS ||--o{ LIKES : "targetType = spot"
    IMAGES ||--o{ LIKES : "targetType = photo"
    USERS ||--o{ REPORTS : files
    SPOTS ||--o{ REPORTS : "targetType = spot"
    COMMENTS ||--o{ REPORTS : "targetType = comment"
    IMAGES ||--o{ REPORTS : "targetType = photo"
    USERS ||--o{ PASSWORD_RESETS : requests
```

Notes on the design:

- **Ratings are their own collection** (a many-to-many between users and gems with a payload, `stars`). A gem's score is never stored; it is a live `$avg` over its ratings, so it can't drift.
- **Favourites and comment likes are embedded arrays** (`users.favourites`, `comments.likes`): small, always read with their parent, updated atomically with `$addToSet`/`$pull`.
- **Likes and reports are polymorphic**: `targetType` says which collection `targetId` points into. The validator restricts `targetType` to the allowed values.
- **Photos live apart from gems** (`images`), so listing every gem doesn't load megabytes of bytes. A gem's cover is whichever image its `imageUrl` points at.
- **Deleting is a cascade in code** (`server/removal.js`). MongoDB has no foreign keys, so removing a gem also removes its ratings, comments, photos, likes, reports and places in favourites. The owner's delete, a moderator's delete, the report queue and account deletion all use the same functions.

## Indexes (`server/db.js`)

| Collection | Index | Why |
|---|---|---|
| spots | `{ location: '2dsphere' }` | Geo index on the map pin. It makes MongoDB reject malformed GeoJSON points and is ready for "near me" (`$near`) queries |
| users | `{ email: 1 }` unique | One account per email, and fast lookup at sign-in |
| users | `{ username: 1 }` unique | One account per username; sign-in and public profiles (`/api/users/:username`) look up by it |
| ratings | `{ spotId: 1, userId: 1 }` unique | One rating per person per gem (the upsert relies on it). It also serves the per-gem `$avg` aggregate |
| ratings | `{ userId: 1 }` | Profile stats, and deleting an account's ratings |
| comments | `{ spotId: 1, createdAt: -1 }` | A gem's comments in date order, comment counts, and the feed's latest-comment preview |
| comments | `{ parentId: 1 }` | Finding replies when a comment is deleted (cascade) |
| comments | `{ userId: 1 }` | Profile "recent comments" and stats, and account deletion |
| images | `{ spotId: 1, createdAt: 1 }` | A gem's gallery in upload order, photo counts, the per-gem upload cap |
| images | `{ createdBy: 1 }` | The per-person upload cap, and account deletion |
| likes | `{ targetType: 1, targetId: 1, userId: 1 }` unique | One like per person per post (a double tap can't count twice). It also serves like counts |
| likes | `{ userId: 1 }` | Account deletion |
| passwordResets | `{ tokenHash: 1 }` unique | Looking up a reset link by its hashed token |
| passwordResets | `{ userId: 1 }` | "Only the newest link works": delete a user's older links |
| passwordResets | `{ expiresAt: 1 }` TTL (`expireAfterSeconds: 0`) | MongoDB deletes each link when it expires |
| reports | `{ targetType: 1, targetId: 1, reporterId: 1 }` unique | One report per person per item. It also serves dismiss/remove by target |
| reports | `{ status: 1, createdAt: -1 }` | The moderators' open queue, newest first |
| reports | `{ reporterId: 1 }` | Account deletion |
