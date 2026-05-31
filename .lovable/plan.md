## Goal
Produce a single PDF (`/mnt/documents/ReconIQ-Walkthrough.pdf`) styled as an internal product walkthrough, grouped by module, with multiple screenshots per page where it makes sense.

## Coverage

**Public site**
- `/` Landing
- `/features` Features overview
- `/sitemap` (if useful as a map)

**Logged-in app** (requires a demo session — see "Open question" below)
- `/app` Dashboard / Command Center
- `/reconciliations` Reconciliations list
- `/reconciliation-engine` Reconciliation Engine + playback
- `/exceptions` Exceptions inbox (+ drill-down panel open)
- `/rule-engine` Rule Engine
- `/ai-learning` AI Learning
- `/risk-heatmap` Risk Heatmap
- `/whats-changed` What's Changed / delta report
- `/audit-trail` Audit Trail
- `/copilot` Finance Copilot
- `/upload` Upload Center
- `/team` Team & roles
- `/settings` Settings

## Approach

1. Launch the browser at 1440×900, capture full-page PNG of each public route.
2. For app routes, sign in once with the demo account, then walk through each route capturing full-page PNGs. Open one representative drill-down (exception detail, reconciliation playback) so the PDF shows depth, not just list views.
3. Save raw screenshots to `/tmp/walkthrough/` (not persisted).
4. Generate the PDF with ReportLab using the FICXIT brand: teal primary `hsl(172 66% 40%)`, violet accent, Space Grotesk / Inter, light theme.
   - Cover page: ReconIQ logo block, title "Product Walkthrough", date, "Internal" tag.
   - Module section dividers (one per group: Overview, Reconciliation, Exceptions & Rules, Intelligence, Audit & Team).
   - Each feature page: H1 feature name, 1–2 sentence description pulled from the existing page header copy, one large screenshot (or 2 stacked when a drill-down is included), small caption with the route.
   - Footer with page number + "ReconIQ · Internal walkthrough".
5. Render every PDF page to JPG, visually QA each one (clipping, blank pages, blurry screenshots, ordering), fix and re-render until clean.
6. Emit `<presentation-artifact>` for the final PDF.

## Technical details
- Browser: `browser--navigate_to_sandbox` + `browser--screenshot { full_page: true }` per route. `act` only used to (a) sign in and (b) open one exception drill-down + one reconciliation playback.
- PDF: Python + ReportLab (Platypus). Letter landscape so screenshots stay legible. Images downscaled to fit content area with aspect preserved.
- QA: `pdftoppm -jpeg -r 120` then read each page image; iterate until clean.

## Open question (will ask once in build mode if unresolved)
Do you have a demo login I should use, or should I use the in-app "Try demo" / seeded demo account if one exists? If neither is available, I'll deliver the public-site portion and stub the app section with a note.

## Out of scope
- No code changes to the app.
- No new marketing copy — descriptions are pulled verbatim from existing `PageHeader` props.
