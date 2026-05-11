## Root cause

In `src/pages/auth/AuthPage.tsx` the Google sign-in is initiated with:

```ts
lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin })
```

`window.location.origin` resolves to `https://reconiq.lovable.app/` — the public Landing route. After the OAuth broker sets the session, the browser lands on `/`, and `Landing.tsx` has no logic to forward an already-signed-in user to `/app`, so the user just sees the marketing page (auth logs confirm `/token` returns 200, so the session is fine — only the post-redirect destination is wrong).

`AuthCallback.tsx` already exists at `/auth/callback` and bounces to `/app`, which is the right landing zone (then `RequireAuth` walks the user through verify-email / KYC as needed).

## Fix (frontend only, minimal)

1. **`src/pages/auth/AuthPage.tsx`** — change the Google OAuth redirect target from the origin to the existing callback route, and preserve the `?from=` deep-link if present:
   ```ts
   const dest = (loc.state as { from?: string } | null)?.from;
   const redirect_uri = `${window.location.origin}/auth/callback${dest ? `?from=${encodeURIComponent(dest)}` : ""}`;
   await lovable.auth.signInWithOAuth("google", { redirect_uri });
   ```

2. **`src/pages/auth/AuthCallback.tsx`** — read the optional `from` query param and forward there, defaulting to `/app`. Also honor `pendingInvite` in `sessionStorage` (same pattern used by the password flow) so invitees end up on `/invite/:token`.

3. **`src/pages/Landing.tsx`** (defense-in-depth) — if `useAuth().session` is present once `loading` is false, redirect to `/app`. This catches any future case where someone with an active session lands on `/` (bookmarks, back-button, OAuth providers that strip query params, etc.).

No edge function, schema, RLS, or Supabase config changes — the OAuth provider, redirect URL allowlist, and managed credentials are all already correct (the auth logs show successful `/token` 200 responses for `provider=google`).

## Verification

- Sign in with Google from `/auth` → should land on `/app` (or onboarding step required by `RequireAuth`), not on `/`.
- Sign in with Google after clicking a deep link (e.g. `/exceptions`) → should land on the original target.
- Already-signed-in user navigating to `/` → auto-forwarded to `/app`.
- Email/password flow unchanged.

## Out of scope

- No changes to `AuthProvider`, RLS, edge functions, KYC flow, or the Lovable Cloud auth provider config.