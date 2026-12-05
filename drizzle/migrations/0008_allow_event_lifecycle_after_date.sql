CREATE OR REPLACE FUNCTION public.validate_event_date() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.event_date<=CURRENT_DATE THEN RAISE EXCEPTION 'Choose a future event date'; END IF;
 ELSIF NEW.event_date IS DISTINCT FROM OLD.event_date THEN
  IF NEW.event_date<=CURRENT_DATE THEN RAISE EXCEPTION 'Choose a future event date'; END IF;
 END IF;
 RETURN NEW;
END; $$;