CREATE TABLE public.demo_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_email text NOT NULL,
  company text NOT NULL,
  team_size text NOT NULL,
  name text,
  message text,
  source text DEFAULT 'landing',
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.demo_requests ENABLE ROW LEVEL SECURITY;

-- No client policies: only service role (edge functions) can read/write.
CREATE INDEX demo_requests_created_at_idx ON public.demo_requests (created_at DESC);