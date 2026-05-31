
GRANT INSERT ON public.audit_events TO authenticated;

DROP POLICY IF EXISTS ae_member_write ON public.audit_events;
CREATE POLICY ae_member_write
  ON public.audit_events
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_org_member(organization_id)
    AND (actor IS NULL OR actor = auth.uid())
  );
