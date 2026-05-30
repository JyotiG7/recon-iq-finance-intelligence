CREATE OR REPLACE FUNCTION public.validate_org_metadata_close_period()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  min_date date := (CURRENT_DATE - INTERVAL '1 year')::date;
  max_date date := (CURRENT_DATE + INTERVAL '2 years')::date;
BEGIN
  IF NEW.close_period_end IS NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.close_period_end < min_date THEN
    RAISE EXCEPTION 'close_period_end cannot be more than 1 year in the past (got %, minimum %)', NEW.close_period_end, min_date
      USING ERRCODE = '22007';
  END IF;
  IF NEW.close_period_end > max_date THEN
    RAISE EXCEPTION 'close_period_end cannot be more than 2 years in the future (got %, maximum %)', NEW.close_period_end, max_date
      USING ERRCODE = '22007';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_validate_org_metadata_close_period ON public.org_metadata;
CREATE TRIGGER trg_validate_org_metadata_close_period
BEFORE INSERT OR UPDATE OF close_period_end ON public.org_metadata
FOR EACH ROW EXECUTE FUNCTION public.validate_org_metadata_close_period();