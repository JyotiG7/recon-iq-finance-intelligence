# Fixes: New Reconciliation + Organization management

## 1. "New Reconciliation" button does nothing

**Cause:** In `src/pages/Reconciliations.tsx`, the `<Button>New reconciliation</Button>` has no `onClick` handler. In ReconIQ, a "reconciliation" is created by uploading the two sides of data in the Workspace → Upload tab; there's no standalone create form.

**Fix:** Make the button start the actual creation flow.
- Wrap the button in `<Link to="/workspace?tab=upload">` (or `useNavigate`) so it jumps straight to the Data Upload step.
- Same behavior for the empty‑state if the table is empty.
- Also wire the **Export** button to a no‑op toast ("Coming soon") so it's obvious it's intentional, and so QA doesn't file the same ticket again.

No backend changes for this part.

## 2. No way to create / review an Organization

Today the app auto‑creates one workspace per signup (`handle_new_user` trigger) and there is no UI to:
- create additional organizations
- rename / review the current one
- switch the active organization
- see the org hierarchy (org → members → roles → KYC status)

### UX

Add a new page **Organizations** at `/organizations`, linked from the sidebar under *System* (next to Settings) and from the top‑bar org switcher.

Page sections:
1. **Org switcher / list** — all organizations the current user belongs to, with role badge and KYC status; "Set active" button per row.
2. **Create organization** form (owner becomes the current user):
   - Name (required)
   - Slug (auto‑generated from name, editable)
   - Optional: legal name, country, business type — pre‑fills a KYC draft
3. **Current organization detail / edit** (admins+ only):
   - Rename, edit slug
   - Members list with role chips (reuses logic from `Team.tsx`)
   - Pending invitations count + link to `/team`
   - KYC status banner + link to KYC form
4. **Hierarchy view** — a simple tree:
   ```text
   Organization: Acme Holdings
     ├── Members (4)
     │     ├── alice@acme.com   owner
     │     ├── bob@acme.com     admin
     │     └── …
     ├── KYC: verified
     └── Created: 2025-04-12
   ```
   (No parent/child org table exists; if the user later wants real multi‑level orgs we'll add a `parent_id` column — out of scope for this pass.)

### Backend

`organizations` has no INSERT RLS policy (intentional — creation must be controlled). Two options:

- **Recommended:** add an edge function `create-organization` that runs with the service role and:
  1. Inserts the org
  2. Inserts an `organization_members` row with `role = 'owner'` for the caller
  3. Updates the caller's `profiles.active_organization_id`
  4. Writes an `audit_events` row

- For rename: add an RLS policy `organizations` UPDATE already exists (`org_admin_update`) — direct client update is fine.

- For "set active": direct `update profiles set active_organization_id = …` (existing `profiles_self_update` policy covers it), but verify membership client‑side and via a check in the edge function for switching.

### Files

**New**
- `src/pages/Organizations.tsx` — the page described above
- `src/components/org/CreateOrgDialog.tsx` — modal form
- `src/components/org/OrgHierarchyTree.tsx` — simple tree view
- `supabase/functions/create-organization/index.ts` — service‑role insert + owner membership + audit
- (config) `supabase/config.toml` block for the function with `verify_jwt = true`

**Edited**
- `src/pages/Reconciliations.tsx` — wire **New reconciliation** to `/workspace?tab=upload`; wire **Export** to a toast
- `src/App.tsx` — register `/organizations` route
- `src/app/Sidebar.tsx` — add "Organizations" nav item under *System*
- `src/app/TopBar.tsx` — if it has an org switcher, link "Manage organizations" to `/organizations`; otherwise add a small switcher
- `src/app/AuthProvider.tsx` — expose a `switchOrg(orgId)` helper

### Out of scope (call out, don't build)
- Multi‑level parent/child organization hierarchy (would need a `parent_organization_id` migration + RLS updates)
- Per‑org data export
- Org deletion (destructive, defer)

## Verification
- Click **New reconciliation** on `/reconciliations` → lands on Workspace → Upload tab.
- From sidebar → Organizations:
  - Create org "Test Co" → appears in list, becomes active, audit_events row written.
  - Rename current org → reflected in TopBar + Sidebar header.
  - Switch active org → `profile.active_organization_id` updates and dashboard data reloads for that org.
