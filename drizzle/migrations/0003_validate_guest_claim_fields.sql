CREATE OR REPLACE FUNCTION public.claim_mystery_gift(p_token uuid,p_box integer,p_name text,p_email text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.events%ROWTYPE; g public.event_gifts%ROWTYPE; email text;
BEGIN
 email:=lower(trim(p_email));
 IF p_name IS NULL OR p_email IS NULL OR p_box IS NULL OR p_box < 1 OR length(trim(p_name)) NOT BETWEEN 1 AND 120 OR length(email)>254 OR email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Enter your name and a valid email'; END IF;
 SELECT * INTO e FROM public.events WHERE share_token=p_token AND status='confirmed' FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('error','This event is not available.'); END IF;
 IF EXISTS(SELECT 1 FROM public.event_gifts WHERE event_id=e.id AND guest_email=email) THEN RETURN jsonb_build_object('error','This email has already unwrapped a gift for this event.'); END IF;
 SELECT * INTO g FROM public.event_gifts WHERE event_id=e.id AND box_number=p_box;
 IF NOT FOUND THEN RETURN jsonb_build_object('error','Choose a valid gift box.'); END IF;
 IF g.claimed_at IS NOT NULL THEN RETURN jsonb_build_object('error','That gift was just picked. Please choose another.'); END IF;
 UPDATE public.event_gifts SET guest_name=trim(p_name),guest_email=email,claimed_at=now() WHERE id=g.id;
 RETURN jsonb_build_object('gift_name',g.gift_name,'amount',g.amount,'currency',g.currency,'number',g.box_number);
END; $$;
REVOKE ALL ON FUNCTION public.claim_mystery_gift(uuid,integer,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_mystery_gift(uuid,integer,text,text) TO anon,authenticated;