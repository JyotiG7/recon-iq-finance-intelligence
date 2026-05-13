## Problem

`src/pages/Landing.tsx` has a `useEffect` that automatically navigates any signed-in user to their workspace/onboarding destination as soon as `/` loads. This is why visiting `/` flashes the landing page and bounces straight to `/workspace`.

```tsx
useEffect(() => {
  if (!loading && session) nav(resolveOnboardingDest(profile, org), { replace: true });
}, [loading, session, profile, org, nav]);
```

This matches the behaviour the user reports and is inconsistent with HireFlow / LumenMind, where `/` always shows the landing page.

## Fix

1. **Remove the auto-redirect `useEffect`** in `src/pages/Landing.tsx` (and the now-unused `useNavigate` / `resolveOnboardingDest` / `useEffect` imports if no longer referenced).
2. **Keep the existing CTAs** (`Sign in` → `/auth`, `Book demo` modal) untouched so anonymous visitors still flow to auth on click.
3. **Add a contextual "Go to app" button** in the top-right nav that only renders when `session` is truthy, linking to `resolveOnboardingDest(profile, org)` (defaults to `/workspace`). This preserves a one-click path back into the product for signed-in visitors without forcing the redirect.

No backend, routing config, or auth changes required — `/` is already a public route outside `RequireAuth`.

## Verification

- Visit `/` while signed in → landing page stays rendered; "Go to app" button appears next to "Sign in".
- Visit `/` while signed out → landing renders as today; "Sign in" / "Book demo" CTAs unchanged.
- Click "Sign in" while signed out → goes to `/auth`.
- Click "Go to app" while signed in → goes to `/workspace` (or onboarding step if applicable).
