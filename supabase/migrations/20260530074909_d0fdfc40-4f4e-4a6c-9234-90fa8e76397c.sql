CREATE TABLE public.user_ui_prefs (
  user_id uuid NOT NULL PRIMARY KEY,
  prefs jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_ui_prefs TO authenticated;
GRANT ALL ON public.user_ui_prefs TO service_role;

ALTER TABLE public.user_ui_prefs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "uip_self_read" ON public.user_ui_prefs
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "uip_self_insert" ON public.user_ui_prefs
  FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "uip_self_update" ON public.user_ui_prefs
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "uip_self_delete" ON public.user_ui_prefs
  FOR DELETE USING (user_id = auth.uid());

CREATE TRIGGER trg_user_ui_prefs_touch
  BEFORE UPDATE ON public.user_ui_prefs
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();