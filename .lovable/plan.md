## Goal
Get clean full-page screenshots for the four routes that came back thin (~12 KB) and then build the final `/mnt/documents/ReconIQ-Walkthrough.pdf`.

## Thin routes to re-shoot
- `/reconciliation-engine` (+ open Playback Theater for a drill-down shot)
- `/rule-engine`
- `/whats-changed`
- `/audit-trail`

## Re-shoot approach
Update `/tmp/capture.mjs` so each problem route:
1. `page.goto(url, { waitUntil: "networkidle" })`
2. Wait for the page's `h1` (PageHeader title) to be visible.
3. Wait for any skeleton/loading element to detach (`[data-loading]`, `.animate-pulse`) with a fallback `waitForTimeout(2500)`.
4. Trigger a small interaction to force lazy content to mount:
   - Reconciliation Engine: click the first row in the matches table, then capture; then click "Playback" to open the theater and capture a second shot.
   - Rule Engine: click the first rule card to expand its detail panel.
   - What's Changed: click the first delta entry to expand the diff.
   - Audit Trail: click the first audit row to open the side panel.
5. `page.waitForLoadState("networkidle")` again, scroll to bottom and back to top to trigger any virtualized renders, then `screenshot({ fullPage: true })`.
6. Validate: reject any output `< 60 KB` and retry once with a longer 4s settle.

Other already-good captures from the previous run are kept as-is.

## PDF assembly (after screenshots are clean)
Python + ReportLab, Letter landscape, FICXIT brand (teal `hsl(172 66% 40%)`, violet accent, Space Grotesk / Inter, light theme).
- Cover page: ReconIQ wordmark block, "Product Walkthrough", date, "Internal" tag.
- Module dividers: Overview · Reconciliation · Exceptions & Rules · Intelligence · Audit & Team.
- Each feature page: H1 + 1–2 sentence description pulled verbatim from the page's `PageHeader` props, one large screenshot (or two stacked when a drill-down exists), route in caption, page-number footer.

## QA
`pdftoppm -jpeg -r 120` every page, read each image, fix any clipping / blank / mis-ordered pages, re-render until clean. QA images stay in `/tmp/`.

## Cleanup
After the PDF ships, revert the temporary demo bypass:
- Migration to unset `is_demo` / `kyc_status` overrides on the walkthrough org/profile (or delete the demo user row).
- Restore previous `auto_confirm_email` auth setting.

## Deliverable
Single `<presentation-artifact>` pointing at `/mnt/documents/ReconIQ-Walkthrough.pdf`.
