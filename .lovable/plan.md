## Problem

In **Organizations → Create new organization**, the **Parent entity** dropdown lists mock Acme entities (Acme Holdings Ltd, Acme US Inc., Acme India Pvt Ltd, …) from `src/lib/mock/data.ts`. It should list the user's own organizations (e.g. *VS Holding*).

Source: `src/pages/Organizations.tsx` line 193 maps `DEMO_ENTITIES` from `@/lib/mock/data` into the SelectContent.

## Fix

Edit **`src/pages/Organizations.tsx`** only:

1. Remove the `entities as DEMO_ENTITIES` import.
2. In the Parent entity `<Select>` inside the Create dialog, render options from the already-loaded `rows` (the user's real org memberships), keeping `"none"` as "— None (top-level) —".
   - Use `r.id` as the option value (stable across renames).
   - Show `r.name` with `/r.slug` as muted hint text.
   - Disable the option corresponding to the org being edited if applicable (N/A for create — there is no self yet).
   - If `rows` is empty, show a disabled "No other organizations yet" item.
3. Keep storage in `useOrgMetadata` unchanged (still `parentEntity: string`). The org-tree renderer at line 301 already matches on both `name` and `id`, so storing the id continues to work.
4. No backend / store / schema changes.

## Out of scope

Other DEMO data usages elsewhere in the app (RuleEngine, UploadCenter, dashboards) — user only flagged the parent-entity dropdown.
