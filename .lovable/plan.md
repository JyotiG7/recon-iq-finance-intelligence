# Plan: Regression test for New/Edit Reconciliation dialogs (non-demo)

Add a component-level integration test using the existing Vitest + React Testing Library setup. It locks in the fix that hides demo entities (Acme Holdings Ltd, etc.) and sources real entity / owner / currency defaults from the active organisation for non-demo users.

## New file

`src/components/recon/NewReconciliationDialog.test.tsx`

## Test setup

- Mock `@/lib/useDemoMode` to return `false`.
- Mock the org/profile hooks used by `useReconFormHelpers` (e.g. `useActiveOrg`, `useUserOrgs`/`useOrgItems`, `useProfile`, and `orgExtras` source) so the dialog sees:
  - userOrgs: `[{ id: "org-test", name: "Test Corp QA" }, { id: "org-sanjay", name: "Sanjay's Workspace" }]`
  - activeOrg: `org-test`
  - profile.full_name: `"Sanjay Gupta"`
  - orgExtras: no `defaultCurrency` set (so fallback `USD` is exercised)
- Mock any Supabase / network module imported transitively to avoid real calls.
- Wrap rendered dialog in the minimal providers it needs (QueryClientProvider, Router, Tooltip, etc.) — mirror what `example.test.ts` and other existing tests do; add a small `renderWithProviders` helper if none exists.

## Assertions — `NewReconciliationDialog`

Render with `open={true}` and:

1. Open the Entity/Organisation `<Select>`; assert:
   - "Test Corp QA" and "Sanjay's Workspace" are present.
   - "Acme Holdings Ltd" and any other `entities[]` demo names are **not** in the document.
   - The "Demo entities" group label / separator is **not** rendered.
2. Default selected entity = `Test Corp QA` (active org).
3. Default currency field shows `USD`.
4. Default owner = `Sanjay Gupta` (from profile, not a demo owner).

## Assertions — `EditReconciliationDialog`

Render with `open={true}` and a fake `recon` prop (real entity id, owner, currency). Assert:

- Entity dropdown contains real orgs only, no demo entities.
- Pre-filled values match the passed `recon` (sanity check that edit mode doesn't fall back to demo defaults).

## Demo-mode counter-test (single case)

Re-mock `useDemoMode` → `true` in one `describe` block and assert "Acme Holdings Ltd" **is** visible and the "Demo entities" separator renders, so the test fails if someone removes the demo path entirely.

## Running

`bunx vitest run src/components/recon/NewReconciliationDialog.test.tsx`

Picked up automatically by the existing vitest `include` glob.

## Technical notes

- Only new test file is added. No production code changes.
- If mocking the org hooks reveals tight coupling (e.g. helpers import from many modules), the test will use `vi.mock` at the top of the file per hook module rather than introducing a context wrapper.
- Uses `@testing-library/user-event` for opening Radix Select; if not already a dep, fall back to firing `pointerdown` on the trigger as Radix expects.
