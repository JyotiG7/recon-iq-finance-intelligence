
-- 1) Lock down audit_events: only service role (backend functions) may insert
DROP POLICY IF EXISTS ae_member_write ON public.audit_events;

CREATE POLICY ae_no_client_insert
  ON public.audit_events
  AS RESTRICTIVE
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (false);

-- 2) Restrict Realtime broadcast/presence subscriptions.
-- The app only uses postgres_changes (which is gated by table RLS),
-- so deny all direct realtime.messages access from clients by default.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
             WHERE n.nspname='realtime' AND c.relname='messages') THEN
    EXECUTE 'ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS rt_deny_client ON realtime.messages';
    EXECUTE $p$CREATE POLICY rt_deny_client ON realtime.messages
              AS RESTRICTIVE FOR ALL TO anon, authenticated
              USING (false) WITH CHECK (false)$p$;
  END IF;
END $$;
