## Problem

The app shell renders the dotted grid + page background on a single element:

```tsx
// src/app/AppShell.tsx
<div className="min-h-screen w-full flex bg-background bg-grid bg-grid-fade">
```

`bg-grid-fade` applies a CSS `mask-image` (radial ellipse, transparent at ~75%) to that element. A CSS mask fades **everything painted by that element**, not just the grid pattern. So the solid `bg-background` color is also masked away toward the left edge, right edge, and corners, exposing the darker `<body>` underneath. That is the hazy/shady halo the user sees.

```text
       top center (opaque) 
            ▲
   ─────────┼─────────       ← grid + bg fully visible
   │        │        │
   │  hazy  │  hazy  │       ← mask fades everything
   │ corner │ corner │          → body color shows through
   ─────────┴─────────
```

## Fix

Move the grid pattern + its fade to a separate, absolutely-positioned background layer. Keep the solid page color on the parent (unmasked) so corners and edges stay uniform.

### Changes

1. **`src/index.css`** — turn `.bg-grid` into a self-contained backdrop utility that includes its own fade, applied as a pseudo-layer:
   - Keep the dotted `radial-gradient` background-image on `.bg-grid`.
   - Apply the `mask-image` directly inside `.bg-grid` (so only the grid dots fade, not the page background).
   - Remove the separate `.bg-grid-fade` utility (or keep it as a no-op alias for safety).

2. **`src/app/AppShell.tsx`** — restructure so the grid is a sibling absolute layer behind the content, not a class on the same element as `bg-background`:
   ```tsx
   <div className="relative min-h-screen w-full flex bg-background">
     <div aria-hidden className="pointer-events-none absolute inset-0 bg-grid" />
     {/* sidebar + main as before, with relative z-10 wrapper */}
   </div>
   ```
   This guarantees the solid background is never masked, only the decorative grid is.

### Validation

- Open `/upload` (current route) and `/app` — corners and side edges should match the center color, no halo.
- Confirm the dotted grid still fades softly toward the bottom/edges.
- Check both light and dark themes.
- Verify TopBar's `backdrop-blur` still reads correctly against the now-uniform background (no behavior change expected).

### Out of scope

- TopBar `backdrop-blur` (functioning as intended; not the source of the edge haze).
- Glass utility, sidebar styling, theme tokens.
