# Component prop contracts

Agreed shapes before building — see `NOTEBOOK.md` for the full component map.

### `SpotCard`
```
props: {
  spot: Spot,
  isFavourite: boolean,
  onToggleFavourite: (id: string) => void,
  onRemoveSpot: (id: string) => void,
  onOpenDetail: (spot: Spot) => void,
}
```

### `SpotGrid`
```
props: {
  spots: Spot[],            // each spot now carries its own isFavourite flag
  onToggleFavourite: (id: string) => void,
  onRemoveSpot: (id: string) => void,
  onOpenDetail: (spot: Spot) => void,
}
```

### `SpotPage` (a gem's own page, `#/gem/<id>`)
```
props: {
  spot: Spot | null,        // null while loading, or if the id doesn't exist
  status: 'loading' | 'ready' | 'error',
  related: Spot[],          // up to 3 other gems with the same vibe
  onToggleFavourite: (id: string) => void,
  onRate: (id: string, stars: number) => void,
  onClearRating: (id: string) => void,
  onRemove: (id: string) => void,   // only offered when spot.canDelete
  cardHandlers: { onToggleFavourite, onRemoveSpot, onOpenDetail },
}
```

### `VibeFilterBar`
```
props: {
  activeVibe: string,       // "all" | one of VIBES
  onChangeVibe: (vibe: string) => void,
}
```

### `AddGemForm`
```
props: {
  isOpen: boolean,
  onClose: () => void,
  onAddSpot: (spot: Spot) => void,
}
```

### `FeaturedGem` (the hero)
```
props: {
  spot: Spot | undefined,   // the isFeatured spot, else the first with a photo; the hero text shows without it
  onOpenDetail: (spot: Spot) => void,
}
```

### `Navbar`
```
props: {
  onAddGemClick: () => void,
  theme: "dark" | "light",
  onToggleTheme: () => void,
}
```

### `VibeShowcase` (the "Explore by Vibe" grid)
```
props: {
  spots: Spot[],             // used for the per-vibe counts
  activeVibe: string,        // "all" | one of VIBES
  onSelectVibe: (vibe: string) => void,   // filters the carousel and scrolls to it
  showCounts: boolean,
}
```

`SpotGrid` renders the spots as a scroll-snap carousel with arrows and page dots.
`SpotCard` is a link to the gem's page (`#/gem/<id>`); `onOpenDetail` is still accepted but no longer needed.
`Pillars`, `Footer`, `Wordmark` and `Icon` take no data (`Wordmark` takes `size`, `Icon` takes `name` and `size`).

`Spot` is defined in `src/data/spots.js` and now includes `imageUrl` (string, optional — falls back to `emoji` when empty), `address`, `notes`, and `menu` (string[], all optional — shown on the gem's own page (`SpotPage`) when present).
