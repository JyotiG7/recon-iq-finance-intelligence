## Overview

Three independent tracks, all landed in one build:

1. **Persistence** — uploads survive refresh.
2. **Multi-sheet picker** — choose a worksheet before mapping.
3. **Multi-tenant + Google auth + email KYC** — real auth, organizations, invitations, RLS-scoped data.

---

## 1. Local persistence for uploads & mappings

Datasets can be tens of thousands of rows, so `localStorage` (5 MB cap, sync) is too small. We'll use **IndexedDB** via the lightweight `idb-keyval` library, wrapped behind a Zustand `persist` middleware with a custom storage adapter.

**Changes**

- New `src/lib/stores/persistStorage.ts` — adapter that satisfies Zustand's `StateStorage` interface backed by `idb-keyval` (`get`/`set`/`del`).
- Refactor `src/lib/stores/upload.ts`:
  - Wrap with `persist(...)`, key `reconiq.upload.v1`.
  - `partialize` to only persist `sourceA`, `sourceB`, plus `lastUpdatedAt` per side.
  - `version: 1` and a `migrate` no-op stub for forward compat.
- Add a **partial-mapping draft** slot so a user can leave the page mid-mapping and come back:
  - `pendingDraft?: { fileName, sheetName, headers, rows, mapping, parsedAt }`
  - Persisted only if rows ≤ 50k (otherwise we keep just headers + mapping, and ask the user to re-drop the file). Banner: "Mapping draft restored — re-drop the file to finish".
- Hydration UX:
  - On first render, show a tiny "Restoring last session…" skeleton until `useUploadStore.persist.hasHydrated()` is true.
  - In `UploadCenter`, surface a "Last upload: 12 minutes ago — clear" chip when staged data exists.
- Engine page already reads from the store; no change needed beyond reacting to hydration.

**Out of scope:** sync to backend (datasets stay on-device until Track 3 lands; then we'll persist *summaries* to the DB, not raw rows — see §3).

---

## 2. Excel multi-sheet picker

Today `parseFile` already returns all sheets; only the first is used. We'll surface a picker.

**Changes**

- `src/lib/recon/parseFile.ts` already returns `ParsedFile.sheets[]` — no change needed.
- In `UploadCenter.tsx`, after parse:
  - If `sheets.length > 1`, set state to a new sub-stage `"sheet"` and render a **sheet picker card** before the mapping table.
  - Picker shows: sheet name, row count, column count, and a 3-row preview tooltip.
  - Selecting a sheet runs `suggestMapping` and advances to the existing mapping stage.
  - Add a "Switch sheet" link in the file chip during mapping/preview to jump back.
- Demo button keeps working (single sheet).
- Excel files with hidden/empty sheets: filter sheets where `headers.length === 0`.

**Edge cases handled:** xlsx with multiple sheets where user picks A from `Sheet1` and B from `Sheet2` of the *same* file (re-upload not required — we cache the parsed `ParsedFile` in component state until the user finishes both sides or clears).

---

## 3. Multi-tenant + Google auth + email KYC

Enable **Lovable Cloud** and build the full auth/tenant/KYC stack.

### Tenant model (per chosen option)

- Each new signup auto-creates one `organization`. The signup user is its `owner`.
- Owners can invite teammates by email (any role: `owner`, `admin`, `member`, `viewer`).
- A user belongs to exactly one org at a time. (Backend supports many-to-many through `organization_members`, so we can flip the switch to a real org-switcher later without schema changes.)
- All user-generated data — uploaded datasets, reconciliations, matches, exceptions, audit events, KYC records — carries `organization_id` and is RLS-gated.

### "Email KYC" (per user clarification)

Lightweight, no external IDV provider:

1. On first signup, user must verify their **work email** via a one-time 6-digit code we email.
2. Then the user submits a short KYC form: legal company name, country/jurisdiction, business email domain, business type (LLC/Corp/Partnership/Individual), tax ID (optional), and a one-line description.
3. The org is marked `kyc_status = 'pending'`. An owner-only **KYC review** page lets the org owner verify the submitted details and mark `verified` (self-attested) — or, if the user is the owner themselves, they go through the form once and the system marks them `verified` after the email-code step succeeds and the form passes basic validation (domain not in disposable-email list, tax ID format check by country).
4. Until `kyc_status = 'verified'`, certain actions are disabled at the UI level **and** at the RLS level (running matches, accepting matches, exporting). Read-only browsing remains available so the demo still feels alive.

### Database schema (migration)

```text
app_role enum: 'owner' | 'admin' | 'member' | 'viewer'
kyc_status enum: 'unsubmitted' | 'pending' | 'verified' | 'rejected'

organizations
  id uuid pk, name text, slug text unique, created_by uuid,
  kyc_status kyc_status default 'unsubmitted',
  kyc_submitted_at, kyc_verified_at, created_at

organization_members  -- separate table avoids RLS recursion
  id uuid pk, organization_id uuid fk, user_id uuid fk auth.users,
  role app_role, invited_by uuid, joined_at, unique(organization_id, user_id)

profiles
  id uuid pk = auth.users.id, full_name, avatar_url,
  email_verified_for_kyc bool default false,
  active_organization_id uuid fk organizations,
  created_at, updated_at

org_invitations
  id uuid pk, organization_id, email citext, role app_role,
  token text unique, invited_by, expires_at, accepted_at

org_kyc_submissions
  id uuid pk, organization_id, submitted_by,
  legal_name, country, business_email_domain, business_type,
  tax_id, description, status kyc_status, reviewed_by, reviewed_at,
  created_at

email_verification_codes
  id uuid pk, user_id, email citext, code_hash text,
  expires_at, consumed_at, attempts int default 0

-- Persistence shells for uploads (large rows stay client-side):
uploaded_dataset_summaries
  id uuid pk, organization_id, side text check in ('A','B'),
  source_file text, sheet_name text, name text,
  row_count int, sum_amount numeric, min_date date, max_date date,
  currencies text[], mapping jsonb, created_by, created_at

reconciliation_runs
  id uuid pk, organization_id, dataset_a_id, dataset_b_id,
  match_count int, exact int, fuzzy int, mm int, suggested int,
  unmatched int, avg_confidence int, run_by, ran_at

exceptions
  (port from current mock shape; tenant-scoped)

audit_events
  (port from current mock shape; tenant-scoped, append-only RLS)
```

**Helper functions (SECURITY DEFINER, search_path = public)** — required to avoid recursive RLS:

- `public.is_org_member(org_id uuid) returns bool`
- `public.has_org_role(org_id uuid, _role app_role) returns bool`
- `public.current_org_id() returns uuid` (reads `profiles.active_organization_id` for `auth.uid()`)
- `public.is_kyc_verified(org_id uuid) returns bool`

**RLS policy pattern (every tenant-scoped table):**

```sql
-- read
USING (organization_id = public.current_org_id() AND public.is_org_member(organization_id))
-- write
WITH CHECK (
  organization_id = public.current_org_id()
  AND public.is_org_member(organization_id)
  AND public.is_kyc_verified(organization_id)
)
```

`audit_events` allows `INSERT` for any member but **no UPDATE/DELETE**.

**Triggers:**

- `auth.users insert` → create `profiles`, create personal `organizations` row, insert `organization_members(role='owner')`, set `profiles.active_organization_id`.
- `org_invitations.accepted_at` set → insert `organization_members` with the stored role.
- `updated_at` triggers on profiles + organizations.

### Auth surface (frontend)

- New routes (public): `/auth`, `/auth/callback`, `/invite/:token`.
- New routes (gated): `/onboarding/verify-email`, `/onboarding/kyc`, `/team`, `/team/invitations`.
- `src/app/AuthProvider.tsx` (new) — `onAuthStateChange` listener set up **before** `getSession()` (per Lovable rule); exposes `user`, `session`, `profile`, `org`, `membership`, `loading`.
- `src/app/RequireAuth.tsx` — route guard. Redirect rules:
  - no session → `/auth`
  - session but `email_verified_for_kyc = false` → `/onboarding/verify-email`
  - email verified but `kyc_status in ('unsubmitted','rejected')` → `/onboarding/kyc`
  - `kyc_status = 'pending'` → allow read-only app, banner "KYC under review"
  - all good → app
- Replace the **role switcher** in `TopBar` with a real account menu: avatar → name + email + org name + role badge + "Invite teammates" + "Sign out". The persona switcher is preserved as a **dev-only** control behind `import.meta.env.DEV` for design QA.
- `useRole` store stays, but its `role` is now hydrated from `membership.role` instead of being user-controlled. Existing `can()` permission map keeps working with minor key alignment (`owner`/`admin` ≈ `controller`+, `member` ≈ `analyst`/`manager`, `viewer` ≈ `auditor`).

### Login providers

- **Email + password** + **Google OAuth** (per platform default for unspecified login). After Google sign-in, the email-KYC step still runs because Google verifies *delivery* but not the *organization context* we need.
- Sign-up form collects: full name, work email, password, organization name. Google OAuth path collects org name on first redirect to `/onboarding/verify-email` if missing.

### Edge functions

1. `send-verification-code` — generates 6-digit code, stores `code_hash` (sha256), expiry 15 min, sends via Lovable's built-in transactional email system. Rate-limited to 3 sends per email per 15 min.
2. `verify-code` — checks hash + expiry + attempts (max 5), marks `profiles.email_verified_for_kyc = true`, returns ok.
3. `submit-kyc` — validates form (zod), checks email domain not on disposable list, country against ISO list, tax-ID format per country (basic regex per US/EU/IN), inserts `org_kyc_submissions`, updates `organizations.kyc_status = 'pending'`. If owner self-submits and all checks pass, auto-promotes to `verified`.
4. `invite-teammate` — owner/admin only; creates `org_invitations` with random 32-byte token, emails the link `/invite/:token`. Acceptance route signs the user up (or attaches to existing user) and creates `organization_members`.

All edge functions: CORS headers, JWT validation via `verifyJwt` helper, zod input validation, structured error responses.

### Tenant-scoped data wiring

- `useUploadStore` extended: when a session exists, after `setSource(side, ds)`:
  - Insert a row in `uploaded_dataset_summaries` with the `mapping` and stats.
  - Local IndexedDB still holds the raw rows under key `org_<id>_source_<side>`.
- On login, hydrate from `uploaded_dataset_summaries` (latest per side) + IndexedDB rows. If summary exists but rows are missing locally, show "Re-upload required on this device" placeholder.
- `Reconciliation Engine` `runMatch` now also writes a `reconciliation_runs` row for audit/history.
- `Exceptions` and `AuditTrail` pages get a thin Supabase-backed list (initial seed: insert the existing mock fixtures into the user's org on first login so the demo stays rich).

### Security memory

After migration, write to `mem://security-memory`:
- Public surfaces: `/auth`, `/invite/:token`, marketing route only.
- All other tables tenant-scoped, no anon access.
- KYC verification is self-attested; do not flag absence of external IDV provider.
- Email verification rate-limited; no plaintext code stored.

---

## Build order (so each step is shippable)

1. **Track 1 — persistence** (no backend, ~30 min of work).
2. **Track 2 — sheet picker** (frontend only, ~30 min).
3. **Track 3a — Cloud + schema + auth screens + Google OAuth** (foundational).
4. **Track 3b — email-code verification + KYC form + KYC review banner**.
5. **Track 3c — invitations + team page + role-driven UI**.
6. **Track 3d — wire uploads / runs / exceptions / audit to org-scoped tables**.

---

## Out of scope (explicit)

- Real third-party identity verification (Persona/Sumsub/Veriff).
- Cross-org switching UI (schema supports it; UI not built).
- Server-side reconciliation execution (matcher stays in-browser).
- Storing raw transaction rows in Postgres (only summaries + mapping; raw rows stay in IndexedDB to keep DB small and avoid PII duplication).
- Moving the matcher to a web worker.
- Org-level billing / plan limits.

---

## Tech notes

- New deps: `idb-keyval` (storage), `zod` (already present via shadcn), `@supabase/supabase-js` (auto with Cloud).
- All new colors/components reuse existing `gradient-ai`, `surface-*`, `shadow-glass` tokens.
- All migrations done via `supabase` migration tool; data inserts (mock seed for new orgs) via insert tool, not migration.
- No Supabase service-role key in client code; only used inside edge functions when strictly needed.
