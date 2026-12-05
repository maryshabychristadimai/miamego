ALTER TABLE public.events ADD COLUMN status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','confirmed'));
ALTER TABLE public.events ADD COLUMN share_token uuid UNIQUE DEFAULT gen_random_uuid();
ALTER TABLE public.events ADD COLUMN spent_usd numeric(14,2);
ALTER TABLE public.events ADD COLUMN confirmed_at timestamptz;
ALTER TABLE public.wallet_transactions ADD COLUMN event_id uuid REFERENCES public.events(id);
ALTER TABLE public.wallet_transactions ADD COLUMN original_amount numeric(14,2);
ALTER TABLE public.wallet_transactions ADD COLUMN original_currency text;
CREATE UNIQUE INDEX wallet_transactions_event_idx ON public.wallet_transactions(event_id) WHERE event_id IS NOT NULL;
CREATE TABLE public.event_gifts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES public.events(id),
 box_number integer NOT NULL CHECK (box_number > 0), gift_name text NOT NULL CHECK (gift_name IN ('Online shopping gift card','Coffee shop gift card','E-book gift card','Music streaming gift card','Wellness gift card')),
 amount numeric(14,2) NOT NULL CHECK (amount >= 0), currency text NOT NULL,
 guest_name text, guest_email text, claimed_at timestamptz,
 UNIQUE(event_id,box_number), UNIQUE(event_id,guest_email)
);
GRANT SELECT ON public.event_gifts TO authenticated;
GRANT ALL ON public.event_gifts TO service_role;
ALTER TABLE public.event_gifts ENABLE ROW LEVEL SECURITY;
CREATE POLICY event_gifts_owner_select ON public.event_gifts FOR SELECT TO authenticated USING (event_id IN (SELECT id FROM public.events WHERE user_id = (select auth.uid())));
CREATE INDEX event_gifts_event_idx ON public.event_gifts(event_id);
CREATE FUNCTION public.confirm_mystery_event(p_event_id uuid, p_gift_names text[]) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.events%ROWTYPE; debit numeric; available numeric; rate numeric;
BEGIN
 SELECT * INTO e FROM public.events WHERE id=p_event_id AND user_id=(select auth.uid()) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
 IF e.status='confirmed' THEN RETURN jsonb_build_object('confirmed',true,'token',e.share_token); END IF;
 IF cardinality(p_gift_names) IS DISTINCT FROM e.guest_count OR EXISTS(SELECT 1 FROM unnest(p_gift_names) n WHERE n IS NULL OR n NOT IN ('Online shopping gift card','Coffee shop gift card','E-book gift card','Music streaming gift card','Wellness gift card')) THEN RAISE EXCEPTION 'Choose one gift per guest'; END IF;
 rate := CASE e.currency WHEN 'USD' THEN 1 WHEN 'GBP' THEN 1.27 WHEN 'EUR' THEN 1.08 WHEN 'AED' THEN 0.27 WHEN 'INR' THEN 0.012 END;
 debit := round(e.total_budget * rate,2);
 SELECT balance INTO available FROM public.wallets WHERE user_id=e.user_id FOR UPDATE;
 IF coalesce(available,0) < debit THEN RETURN jsonb_build_object('confirmed',false,'message','Please top up'); END IF;
 UPDATE public.wallets SET balance=balance-debit WHERE user_id=e.user_id;
 INSERT INTO public.wallet_transactions(user_id,description,amount,event_id,original_amount,original_currency) VALUES(e.user_id,'Event: '||e.name,-debit,e.id,e.total_budget,e.currency);
 INSERT INTO public.event_gifts(event_id,box_number,gift_name,amount,currency)
 SELECT e.id,row_number() OVER(),gift_name,floor(e.total_budget*100/e.guest_count)/100,e.currency FROM (SELECT n AS gift_name FROM unnest(p_gift_names) n ORDER BY random()) shuffled;
 UPDATE public.events SET status='confirmed',spent_usd=debit,confirmed_at=now() WHERE id=e.id;
 RETURN jsonb_build_object('confirmed',true,'token',e.share_token);
END; $$;
REVOKE ALL ON FUNCTION public.confirm_mystery_event(uuid,text[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.confirm_mystery_event(uuid,text[]) TO authenticated;
CREATE FUNCTION public.mystery_game(p_token uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.events%ROWTYPE; boxes jsonb; picked integer;
BEGIN
 SELECT * INTO e FROM public.events WHERE share_token=p_token AND status='confirmed';
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('number',box_number,'taken',claimed_at IS NOT NULL) ORDER BY box_number),'[]'::jsonb),count(*) FILTER(WHERE claimed_at IS NOT NULL) INTO boxes,picked FROM public.event_gifts WHERE event_id=e.id;
 RETURN jsonb_build_object('name',e.name,'total',e.guest_count,'unwrapped',picked,'boxes',boxes);
END; $$;
REVOKE ALL ON FUNCTION public.mystery_game(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mystery_game(uuid) TO anon,authenticated;
CREATE FUNCTION public.claim_mystery_gift(p_token uuid,p_box integer,p_name text,p_email text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.events%ROWTYPE; g public.event_gifts%ROWTYPE; email text;
BEGIN
 email:=lower(trim(p_email));
 IF length(trim(p_name)) NOT BETWEEN 1 AND 120 OR length(email)>254 OR email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Enter your name and a valid email'; END IF;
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