# Walkthrough PDF — Option C (Polish + Seed Data)

Going with both fixes so every page is a real product shot with clean typography.

## 1. Polish (fixes font + route bugs)
- Register **Space Grotesk** (display) and **Inter** (body) TTFs in ReportLab so titles stop rendering as "0 verview" / overlapping kerning.
- Fix `/whats-changed` capture: wait for actual heading text, not just `networkidle`, so p20 stops falling back to the Reconciliation Manager.
- Drop duplicate Engine page (p11); replace with a real Playback Theater shot once data is seeded.
- Re-shoot the two tall public pages (Landing, Features) as **multi-page slices** instead of one squashed landscape strip, so copy is legible.

## 2. Seed demo data (fixes 8 "No data yet" pages)
Insert into the walkthrough org (`demo-walkthrough@reconiq.test`) via a one-shot SQL migration scoped to that org id:
- 1 `reconciliations` row (Bank ↔ GL, Sep close, ~$1.2M, status `in_progress`) with realistic `matched/total/exceptions`.
- 1 `reconciliation_runs` row tied to it (exact/fuzzy/suggested/unmatched populated, avg confidence 92).
- ~60 `transactions` (30 per side) with a mix of exact, fuzzy, and unmatched.
- ~12 `matches` (auto + suggested + manual) so the Engine and Playback views have rows to expand.
- ~6 `exceptions_v2` across categories (amount mismatch, missing counterparty, investigation) with `ai_suggestion` JSON so Copilot suggestions render.
- ~8 `audit_events` (rule edits, match approvals, KYC, period close) so Audit Trail shows a real timeline.
- 2 `rules` + matching `rule_telemetry` (uses/accepts/rejects) so Rule Engine analytics light up.
- `org_metadata` row with parent_entity name, owner, currency, close_period_end → fixes UUID-as-entity bug in Close Overview.

All seed data tagged with a recognizable marker (e.g. reference prefix `WT-`) so we can clean it up later if needed.

## 3. Re-shoot + rebuild
- Update `/tmp/wt/capture.mjs`:
  - Per-route `waitForSelector` on the actual H1/heading text (not just networkidle).
  - For Engine + Exceptions, click first row to open the side panel before capture.
  - For Playback Theater, trigger the timeline scrubber.
- Re-run all 19 captures, verify each > 95 KB and visually non-empty.
- Update `/tmp/wt/build_pdf.py`:
  - Register TTF fonts, swap Helvetica → Space Grotesk/Inter throughout.
  - Slice tall public-page screenshots across multiple pages.
- Rebuild `/mnt/documents/ReconIQ-Walkthrough_v2.pdf` (keep v1 for diff).

## 4. QA
- `pdftoppm` render all pages, page-by-page checklist again.
- Target: 25/25 ✅, zero ⚠️/❌.
- Report summary back with before/after counts.

## Out of scope
- App-side bug fixes from the WhatsApp screenshot (tracked separately).
- Reverting the demo user password / auth tweaks — will do after you confirm the deck is final.

## Technical notes
- Seed migration uses fixed UUIDs scoped to the walkthrough org so it's idempotent (ON CONFLICT DO NOTHING).
- TTF fonts fetched from Google Fonts to `/tmp/wt/fonts/` and registered via `pdfmetrics.registerFont(TTFont(...))` + `registerFontFamily` for bold/italic variants.
- Capture interactions use Playwright `locator().first().click()` with a try/catch so a missing row doesn't abort the run.

Estimated time: ~25 min end-to-end.
