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

### `SpotDetail`
```
props: {
  spot: Spot | null,        // null means closed
  isFavourite: boolean,
  onClose: () => void,
  onToggleFavourite: (id: string) => void,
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

### `FeaturedGem`
```
props: {
  spot: Spot,   // the spot with isFeatured === true
}
```

`Spot` is defined in `src/data/spots.js` and now includes `imageUrl` (string, optional — falls back to `emoji` when empty), `address`, `notes`, and `menu` (string[], all optional — shown in the `SpotDetail` modal when present).
