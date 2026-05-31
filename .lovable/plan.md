# Rebuild ReconIQ Walkthrough PDF (v3)

## Goal
Regenerate the product walkthrough PDF using the latest fixes (entity names, multi-currency totals, data-driven readiness, demo isolation, dynamic rule entities, audit backfill) so every captured page reflects real walkthrough-org data.

## Steps

1. **Verify fixes in preview**
   - Log into walkthrough org and spot-check Dashboard, Rule Engine, Audit Trail, What's Changed, Risk Heatmap.
   - Confirm: entity names render (not UUIDs), Financial Impact shows grouped currencies, Readiness card uses `org_metadata.close_period_end`, demo fixtures absent, rule entity filter lists real orgs, audit shows backfilled `reconciliation.created` events.

2. **Re-shoot affected screens**
   - Run `/tmp/wt/capture.mjs` scoped to: Dashboard, Reconciliations list, Audit Trail, Rule Engine, What's Changed, Risk Heatmap.
   - Keep existing screenshots for unaffected routes (Landing, Features, Upload, Copilot, Settings, Team, etc.).
   - Use heading-aware `waitForFunction` plus a 1.5s settle to avoid the prior Audit Trail race; assert non-empty table rows before snapshotting.

3. **Rebuild PDF**
   - Run `/tmp/wt/build_pdf.py` with Space Grotesk + Inter registered, FICXIT branding, section dividers.
   - Output: `/mnt/documents/ReconIQ-Walkthrough_v3.pdf`.

4. **QA pass (mandatory)**
   - `pdftoppm -jpeg -r 120 ReconIQ-Walkthrough_v3.pdf /tmp/qa/page` and visually inspect every page.
   - Checklist: no UUIDs, no "$NaN" or hardcoded "9 days / 2 of 6", no demo Acme entities outside the demo section, audit page populated, no clipped text, fonts render cleanly.
   - Fix and re-shoot any page that fails; re-run QA until clean.

5. **Deliver**
   - Emit `<presentation-artifact>` for `ReconIQ-Walkthrough_v3.pdf` with a short QA summary (issues found + fixes, or "clean pass").

## Notes
- No application source changes in this step — purely capture + assembly.
- Keep v2 in place for comparison; do not overwrite.
