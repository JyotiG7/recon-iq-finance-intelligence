ALTER TABLE public.user_ui_prefs REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.user_ui_prefs;