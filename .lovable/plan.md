## Plan

1. **Fix “No detail captured” display**
   - Update `/audit` so it renders any non-empty `details` JSON, not only `details.changes`.
   - Keep the existing field-diff table for structured `changes`, but show key/value details for events like `organization.created`, `upload.ingested`, `rule.created`, and `reconciliation.run`.

2. **Make rule audit details complete**
   - Ensure rule creation logs include rule name, type, scope, priority, enabled status, and conditions.
   - Ensure rule updates/toggles/deletes expose their details in the UI even if the payload is not a `changes` diff.

3. **Make upload and reconciliation actions visible in Audit Trail**
   - Confirm the frontend action paths that users are currently using are actually calling the backend audit function.
   - If uploads/runs are still local-only in the UI, add audit logging to those local paths so “uploaded data again” and “run reconciliation again” create audit rows.

4. **Fix existing organization-created detail rendering**
   - The current event already has details (`name`, `slug`) in the backend response, but the UI ignores it because it only recognizes `details.changes`.
   - After the UI fix, that row will no longer show “No detail captured.”

5. **Validate**
   - Check the `/audit` request and UI behavior after the change.
   - Verify the expected events appear with readable details: organization created, rule created, upload/stage data, and reconciliation run.

## Technical notes

- The current `/audit` response contains details for `organization.created`:
  `{"name":"Test Corp QA","slug":"test-corp-qa-a3f3ae"}`
- The bug is primarily in `src/pages/AuditTrail.tsx`: it only renders `details.changes`, then falls through to “No detail captured.”
- The likely secondary issue is that the current UI upload/reconciliation flows use local stores and `runMatch(...)`, not always the backend `ingest-transactions` / `reconcile-run` functions that already record audit events.