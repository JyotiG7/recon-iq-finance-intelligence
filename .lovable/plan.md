# Fixes

## 1. Upload data button → 404
`src/pages/ReconciliationManager.tsx` links the empty-state CTA to `/app/upload`, but the route registered in `src/App.tsx` is `/upload` (no `/app` prefix; `/app` only redirects to `/workspace`).

**Change:** update the `EmptyState` `action.to` from `/app/upload` to `/upload`.

Also do a quick sweep for any other stray `/app/...` links and fix them to match the real routes.

## 2. Close-period badge missing in TopBar
In `src/app/TopBar.tsx` the badge currently renders only when `isDemo || close.configured`. For a real user (Vishal) who hasn't set `closePeriodEnd` yet, the badge disappears entirely — which is what the screenshot shows.

**Change:** always render the badge for signed-in users. When `closePeriodEnd` is not configured, fall back to the end of the current month (the existing `getClosePeriod` already does this) and keep the tooltip hint "Set a close period end date in organization settings" so users know it's a default. When configured, show the real label/days-left exactly as today.

No DB or business-logic changes — purely frontend routing + conditional render tweaks.
