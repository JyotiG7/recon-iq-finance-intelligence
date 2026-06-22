## Problem

In the Playback Theater screenshot, the app's left navigation Sidebar (Reconciliation Manager, Data Upload, …) is painted on top of the theater's left "Stats" column — those tiles render as empty teal cards because the sidebar covers them.

## Root cause

Stacking-context conflict in `src/app/AppShell.tsx`:

```
<div class="relative min-h-screen flex">
  <Sidebar class="sticky z-30" />              ← own stacking context at z-30 (root)
  <div class="relative z-10">                  ← creates a stacking context capped at z-10
    <main><Outlet/></main>                     ← PlaybackTheater renders here
  </div>
</div>
```

`PlaybackTheater` uses `fixed inset-0 z-50`, but because it lives inside the `relative z-10` wrapper, its effective stacking against the sidebar is `z-10`, which is below the sidebar's `z-30`. The fixed positioning escapes layout flow but not the parent's stacking context. Hence the sidebar paints over the theater's left column.

## Fix

Render `PlaybackTheater`'s root into `document.body` via `createPortal`, so it lives outside the `z-10` wrapper and its `z-50` wins over the sidebar's `z-30`. No other layout/behavior changes.

### Technical change

- `src/components/recon/PlaybackTheater.tsx`
  - Import `createPortal` from `react-dom`.
  - Wrap the returned `<motion.div …>` (the existing `fixed inset-0 z-50 …` root) in `createPortal(…, document.body)`.
  - Keep all classes, keyboard handlers, and child layout unchanged.

No edits to `AppShell.tsx`, `Sidebar.tsx`, or other components — keeps the sidebar's existing z-index behavior intact for all other pages.

## Verification

- Open any reconciliation → Playback Theater → confirm the left Stats column (Matched / AI fuzzy / Exceptions / Rules learned / Value reconciled) is fully visible and the sidebar is hidden behind the backdrop.
- Esc and Space shortcuts still work; transport bar still visible at the bottom.