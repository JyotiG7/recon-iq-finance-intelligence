# Replace ReconIQ logo

The logo is centralized — four files import `@/assets/reconiq-logo-full.png` (Sidebar, AuthPage, Sitemap, Landing). Replacing that single asset updates every page that shows the wordmark.

## Steps
1. Overwrite `src/assets/reconiq-logo-full.png` with the uploaded `ReconIQ_logo.png` (gold shield + RECONIQ wordmark).
2. Also overwrite `src/assets/reconiq-logo.png` (icon-only variant used as a fallback) with the same new image so any incidental reference stays consistent.
3. Leave all import paths and `<img>` sizing classes unchanged — no component edits needed.

## Notes
- The new artwork has a white background. Existing usages render on light surfaces (sidebar, auth, sitemap, landing header) so it will blend cleanly. If you'd rather have a transparent-background version for dark surfaces, say the word and I'll run background removal as an extra step.
- No code changes, just the asset swap.
