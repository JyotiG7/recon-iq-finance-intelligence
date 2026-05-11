## Plan

1. **Centralize post-login destination logic**
   - Add a small helper in `AuthProvider` that determines the correct landing path after sign-in:
     - No verified KYC email -> `/onboarding/verify-email`
     - Email verified and KYC unsubmitted/rejected -> `/onboarding/kyc`
     - KYC pending/verified -> `/app`
   - This prevents `/` and `/auth/callback` from guessing before profile/org context is loaded.

2. **Fix Google OAuth callback navigation**
   - Update `AuthCallback.tsx` to wait until auth context finishes loading, then route using the centralized onboarding destination.
   - Preserve invite handling (`pendingInvite`) first.
   - Only honor a `from` route if the user is already allowed to access it; otherwise send them to the required onboarding step.

3. **Fix password sign-in navigation**
   - Update `AuthPage.tsx` so email/password sign-in does not immediately navigate to `/app` before context refresh completes.
   - Route through the same post-login logic or `/auth/callback` flow so KYC gating is consistent across Google and password login.

4. **Fix signed-in users landing on `/`**
   - Update `Landing.tsx` to use the same computed destination after loading, so signed-in users go to KYC when required and dashboard only when onboarding is complete.

5. **Validation**
   - Check that the route flow is:
     - Google sign-in -> `/auth/callback` -> `/onboarding/verify-email` or `/onboarding/kyc` or `/app`
     - Existing signed-in visit to `/` -> same destination logic
     - Direct visit to protected routes still uses `RequireAuth` as the safety gate.