## Goal
Open `/mnt/documents/ReconIQ-Walkthrough.pdf` and verify, page by page, that every promised route is captured with full content (no 404s, no blank canvases, no skeletons, no clipping).

## Method
1. `pdftoppm -jpeg -r 110 /mnt/documents/ReconIQ-Walkthrough.pdf /tmp/qa/p` → 25 page images.
2. Read each page image with `code--view` and grade it against the expected route.
3. Record results in a checklist table with columns: `Page · Route · Expected feature · Status (✅ / ⚠️ / ❌) · Notes`.
4. Flag any page that shows: 404, empty hero, missing chrome, skeleton still visible, clipping, wrong route, or hard-coded UUIDs / demo-only data leaking through (per the user's earlier bug list in the attached screenshot — Audit Trail empty, Rule Engine showing demo entities, Close Overview showing UUID entity names, etc.).
5. Summarize: total ✅ / ⚠️ / ❌, and for every ⚠️/❌ propose the fix (re-shoot with different interaction, seed data, or app-side bug to file).

## Deliverable
A single checklist message in chat — no file changes. If issues are found, I'll list concrete remediation options for you to pick from before any re-shoot or code fix.

## Out of scope
- Re-shooting screenshots or rebuilding the PDF (only after you approve based on the checklist).
- Fixing the app bugs from the WhatsApp screenshot — those stay tracked separately.
