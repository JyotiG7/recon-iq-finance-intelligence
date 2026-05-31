# Continue: finish ReconIQ-Walkthrough_v3.pdf

Pick up where the previous turn stopped. Capture infra is rebuilt (Playwright + nix Chromium, fonts downloaded, walkthrough user password reset, signup→signin toggle patched in `/tmp/wt/capture.mjs`).

## Steps

1. **Re-run capture** — `node /tmp/wt/capture.mjs` against `https://reconiq.lovable.app` with the demo walkthrough user. Verify login redirects off `/auth` and spot-check `03-dashboard.png` shows the real dashboard (not the signup card).
2. **Repair any failed shots** — if a route 404s or shows an empty state, add a per-route fix (longer settle, row click, or skip).
3. **Write `/tmp/wt/build_pdf.py`** — ReportLab, landscape Letter, registers Space Grotesk + Inter from `/tmp/wt/fonts/`. Cover + 5 section dividers (Overview, Reconciliation, Exceptions & Rules, Intelligence, Audit & Team) + one page per screenshot (sliced pages get one PDF page per slice). FICXIT teal/violet branding, page-number footer, route caption.
4. **Build** → `/mnt/documents/ReconIQ-Walkthrough_v3.pdf` (keep v1/v2 intact).
5. **QA** — `pdftoppm -jpeg -r 110` and visually inspect every page. Checklist: no UUIDs, no demo Acme leakage outside seeded data, audit page populated, multi-currency totals on dashboard, no clipped/overlapping text, fonts render cleanly. Fix and re-shoot until clean.
6. **Deliver** — emit `<presentation-artifact path="ReconIQ-Walkthrough_v3.pdf" mime_type="application/pdf">` with a QA summary (issues found + fixes, or "clean pass").

## Notes
- No application source changes — purely capture + assembly.
- Published URL is used because the preview URL is gated by Lovable auth; if the published deploy is stale relative to the latest source fixes, that gets called out in the QA summary so the user can publish and rerun.
