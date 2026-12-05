ALTER TABLE public.events ADD COLUMN closed_at timestamptz;
ALTER TABLE public.events ADD COLUMN returned_usd numeric(14,2) NOT NULL DEFAULT 0 CHECK (returned_usd >= 0);
ALTER TABLE public.wallets ADD COLUMN refund_hold numeric(14,2) NOT NULL DEFAULT 0 CHECK (refund_hold >= 0);
ALTER TABLE public.wallet_top_ups ADD COLUMN stripe_payment_intent_id text;
ALTER TABLE public.wallet_top_ups ADD COLUMN refunded_cents integer NOT NULL DEFAULT 0 CHECK (refunded_cents >= 0 AND refunded_cents <= amount_cents);
ALTER TABLE public.wallet_transactions ADD COLUMN returned_event_id uuid REFERENCES public.events(id);
CREATE UNIQUE INDEX wallet_transactions_returned_event_idx ON public.wallet_transactions(returned_event_id) WHERE returned_event_id IS NOT NULL;
CREATE TABLE public.wallet_refund_requests (id uuid PRIMARY KEY, user_id uuid NOT NULL, amount_cents integer NOT NULL CHECK (amount_cents > 0), status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','succeeded','partial','failed')), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.wallet_refund_requests TO authenticated;
GRANT ALL ON public.wallet_refund_requests TO service_role;
ALTER TABLE public.wallet_refund_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY wallet_refund_requests_owner_select ON public.wallet_refund_requests FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
CREATE INDEX wallet_refund_requests_owner_idx ON public.wallet_refund_requests(user_id,created_at DESC);
CREATE UNIQUE INDEX wallet_refund_one_pending_owner_idx ON public.wallet_refund_requests(user_id) WHERE status='pending';
CREATE TABLE public.wallet_refund_items (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), refund_request_id uuid NOT NULL REFERENCES public.wallet_refund_requests(id), top_up_id uuid NOT NULL REFERENCES public.wallet_top_ups(id), amount_cents integer NOT NULL CHECK (amount_cents > 0), status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','succeeded','failed')), stripe_refund_id text UNIQUE, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(refund_request_id,top_up_id));
GRANT SELECT ON public.wallet_refund_items TO authenticated;
GRANT ALL ON public.wallet_refund_items TO service_role;
ALTER TABLE public.wallet_refund_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY wallet_refund_items_owner_select ON public.wallet_refund_items FOR SELECT TO authenticated USING (refund_request_id IN (SELECT id FROM public.wallet_refund_requests WHERE user_id=(select auth.uid())));
CREATE INDEX wallet_refund_items_top_up_idx ON public.wallet_refund_items(top_up_id);
ALTER TABLE public.wallet_transactions ADD COLUMN refund_request_id uuid UNIQUE REFERENCES public.wallet_refund_requests(id);
COMMENT ON COLUMN public.wallet_transactions.returned_event_id IS 'Returns unused gift credits only. Service fee transactions are never returned.';
CREATE FUNCTION public.close_mystery_event_internal(p_event_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.events%ROWTYPE; original_return numeric; usd_return numeric; claimed_original numeric; rate numeric;
BEGIN
 SELECT * INTO e FROM public.events WHERE id=p_event_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
 IF e.closed_at IS NOT NULL THEN RETURN jsonb_build_object('closed',true,'returned',e.returned_usd); END IF;
 usd_return:=0;
 IF e.status='confirmed' THEN
  SELECT coalesce(sum(amount) FILTER(WHERE claimed_at IS NOT NULL),0) INTO claimed_original FROM public.event_gifts WHERE event_id=e.id;
  original_return:=greatest(e.total_budget-claimed_original,0);
  rate:=CASE e.currency WHEN 'USD' THEN 1 WHEN 'GBP' THEN 1.27 WHEN 'EUR' THEN 1.08 WHEN 'AED' THEN 0.27 WHEN 'INR' THEN 0.012 END;
  usd_return:=greatest(coalesce(e.spent_usd,0)-round(claimed_original*rate,2),0);
  PERFORM 1 FROM public.wallets WHERE user_id=e.user_id FOR UPDATE;
  IF original_return>0 OR usd_return>0 THEN
   UPDATE public.wallets SET balance=balance+usd_return WHERE user_id=e.user_id;
   INSERT INTO public.wallet_transactions(user_id,description,amount,returned_event_id,original_amount,original_currency) VALUES(e.user_id,'Returned from '||e.name,usd_return,e.id,original_return,e.currency);
  END IF;
 END IF;
 UPDATE public.events SET closed_at=now(),returned_usd=usd_return WHERE id=e.id;
 RETURN jsonb_build_object('closed',true,'returned',usd_return);
END; $$;
REVOKE ALL ON FUNCTION public.close_mystery_event_internal(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.close_mystery_event_internal(uuid) TO service_role;
CREATE FUNCTION public.close_owner_event(p_event_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM 1 FROM public.events WHERE id=p_event_id AND user_id=(select auth.uid()) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
 RETURN public.close_mystery_event_internal(p_event_id);
END; $$;
REVOKE ALL ON FUNCTION public.close_owner_event(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.close_owner_event(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.confirm_mystery_event(p_event_id uuid,p_gift_names text[]) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.events%ROWTYPE; debit numeric; fee numeric; total numeric; available numeric; rate numeric;
BEGIN
 SELECT * INTO e FROM public.events WHERE id=p_event_id AND user_id=(select auth.uid()) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
 IF e.closed_at IS NOT NULL THEN RAISE EXCEPTION 'Event is closed'; END IF;
 IF e.status='confirmed' THEN RETURN jsonb_build_object('confirmed',true,'token',e.share_token); END IF;
 IF cardinality(p_gift_names) IS DISTINCT FROM e.guest_count OR EXISTS(SELECT 1 FROM unnest(p_gift_names) n WHERE n IS NULL OR n NOT IN ('Online shopping gift card','Coffee shop gift card','E-book gift card','Music streaming gift card','Wellness gift card')) THEN RAISE EXCEPTION 'Choose one gift per guest'; END IF;
 rate:=CASE e.currency WHEN 'USD' THEN 1 WHEN 'GBP' THEN 1.27 WHEN 'EUR' THEN 1.08 WHEN 'AED' THEN 0.27 WHEN 'INR' THEN 0.012 END;
 debit:=round(e.total_budget*rate,2); fee:=round(debit*0.05,2); total:=debit+fee;
 SELECT balance-refund_hold INTO available FROM public.wallets WHERE user_id=e.user_id FOR UPDATE;
 IF coalesce(available,0)<total THEN RETURN jsonb_build_object('confirmed',false,'message','Please top up'); END IF;
 UPDATE public.wallets SET balance=balance-total WHERE user_id=e.user_id;
 INSERT INTO public.wallet_transactions(user_id,description,amount,event_id,original_amount,original_currency) VALUES(e.user_id,'Event: '||e.name,-debit,e.id,e.total_budget,e.currency);
 INSERT INTO public.wallet_transactions(user_id,description,amount,service_fee_event_id) VALUES(e.user_id,'Service fee: '||e.name,-fee,e.id);
 INSERT INTO public.event_gifts(event_id,box_number,gift_name,amount,currency) SELECT e.id,row_number() OVER(),gift_name,floor(e.total_budget*100/e.guest_count)/100,e.currency FROM (SELECT n AS gift_name FROM unnest(p_gift_names) n ORDER BY random()) shuffled;
 UPDATE public.events SET status='confirmed',spent_usd=debit,service_fee_usd=fee,confirmed_at=now() WHERE id=e.id;
 RETURN jsonb_build_object('confirmed',true,'token',e.share_token);
END; $$;
CREATE OR REPLACE FUNCTION public.claim_mystery_gift(p_token uuid,p_box integer,p_name text,p_email text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.events%ROWTYPE; g public.event_gifts%ROWTYPE; email text;
BEGIN
 email:=lower(trim(p_email));
 IF p_name IS NULL OR p_email IS NULL OR p_box IS NULL OR p_box<1 OR length(trim(p_name)) NOT BETWEEN 1 AND 120 OR length(email)>254 OR email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Enter your name and a valid email'; END IF;
 SELECT * INTO e FROM public.events WHERE share_token=p_token AND status='confirmed' FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('error','This event is not available.'); END IF;
 IF e.closed_at IS NOT NULL THEN RETURN jsonb_build_object('error','This event is closed. Thanks for joining!'); END IF;
 IF EXISTS(SELECT 1 FROM public.event_gifts WHERE event_id=e.id AND guest_email=email) THEN RETURN jsonb_build_object('error','This email has already unwrapped a gift for this event.'); END IF;
 SELECT * INTO g FROM public.event_gifts WHERE event_id=e.id AND box_number=p_box;
 IF NOT FOUND THEN RETURN jsonb_build_object('error','Choose a valid gift box.'); END IF;
 IF g.claimed_at IS NOT NULL THEN RETURN jsonb_build_object('error','That gift was just picked. Please choose another.'); END IF;
 UPDATE public.event_gifts SET guest_name=trim(p_name),guest_email=email,claimed_at=now() WHERE id=g.id;
 IF NOT EXISTS(SELECT 1 FROM public.event_gifts WHERE event_id=e.id AND claimed_at IS NULL) THEN PERFORM public.close_mystery_event_internal(e.id); END IF;
 RETURN jsonb_build_object('gift_name',g.gift_name,'amount',g.amount,'currency',g.currency,'number',g.box_number);
END; $$;
CREATE OR REPLACE FUNCTION public.mystery_game(p_token uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.events%ROWTYPE; boxes jsonb; picked integer;
BEGIN
 SELECT * INTO e FROM public.events WHERE share_token=p_token AND status='confirmed';
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('number',box_number,'taken',claimed_at IS NOT NULL) ORDER BY box_number),'[]'::jsonb),count(*) FILTER(WHERE claimed_at IS NOT NULL) INTO boxes,picked FROM public.event_gifts WHERE event_id=e.id;
 RETURN jsonb_build_object('name',e.name,'total',e.guest_count,'unwrapped',picked,'closed',e.closed_at IS NOT NULL,'boxes',boxes);
END; $$;
CREATE FUNCTION public.begin_wallet_refund(p_request_id uuid,p_amount_cents integer) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid:=(select auth.uid()); available numeric; existing public.wallet_refund_requests%ROWTYPE; t public.wallet_top_ups%ROWTYPE; remaining integer; capacity integer; allocation integer;
BEGIN
 IF uid IS NULL OR p_request_id IS NULL OR p_amount_cents IS NULL OR p_amount_cents<1 OR p_amount_cents>99999999 THEN RAISE EXCEPTION 'Enter a valid refund amount'; END IF;
 SELECT balance-refund_hold INTO available FROM public.wallets WHERE user_id=uid FOR UPDATE;
 SELECT * INTO existing FROM public.wallet_refund_requests WHERE id=p_request_id;
 IF FOUND THEN
  IF existing.user_id<>uid OR existing.amount_cents<>p_amount_cents THEN RAISE EXCEPTION 'Refund request does not match'; END IF;
  RETURN existing.id;
 END IF;
 IF EXISTS(SELECT 1 FROM public.wallet_refund_requests WHERE user_id=uid AND status='pending') THEN RAISE EXCEPTION 'A refund is already processing. Resume that refund first.'; END IF;
 IF coalesce(available,0)*100<p_amount_cents THEN RAISE EXCEPTION 'Refund exceeds your available balance'; END IF;
 INSERT INTO public.wallet_refund_requests(id,user_id,amount_cents) VALUES(p_request_id,uid,p_amount_cents);
 remaining:=p_amount_cents;
 FOR t IN SELECT * FROM public.wallet_top_ups WHERE user_id=uid AND status='credited' AND stripe_session_id IS NOT NULL ORDER BY credited_at DESC NULLS LAST,created_at DESC,id DESC FOR UPDATE LOOP
  SELECT t.amount_cents-t.refunded_cents-coalesce(sum(amount_cents) FILTER(WHERE status='pending'),0) INTO capacity FROM public.wallet_refund_items WHERE top_up_id=t.id;
  allocation:=least(remaining,greatest(capacity,0));
  IF allocation>0 THEN INSERT INTO public.wallet_refund_items(refund_request_id,top_up_id,amount_cents) VALUES(p_request_id,t.id,allocation); remaining:=remaining-allocation; END IF;
  EXIT WHEN remaining=0;
 END LOOP;
 IF remaining>0 THEN RAISE EXCEPTION 'Refund exceeds the remaining original card payments'; END IF;
 UPDATE public.wallets SET refund_hold=refund_hold+p_amount_cents::numeric/100 WHERE user_id=uid;
 RETURN p_request_id;
END; $$;
REVOKE ALL ON FUNCTION public.begin_wallet_refund(uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.begin_wallet_refund(uuid,integer) TO authenticated;
CREATE FUNCTION public.settle_wallet_refund_item(p_item_id uuid,p_stripe_refund_id text,p_status text,p_amount_cents integer,p_payment_intent_id text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE i public.wallet_refund_items%ROWTYPE; r public.wallet_refund_requests%ROWTYPE; t public.wallet_top_ups%ROWTYPE; rid uuid; succeeded integer; pending integer;
BEGIN
 SELECT refund_request_id INTO rid FROM public.wallet_refund_items WHERE id=p_item_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown refund'; END IF;
 SELECT * INTO r FROM public.wallet_refund_requests WHERE id=rid;
 PERFORM 1 FROM public.wallets WHERE user_id=r.user_id FOR UPDATE;
 SELECT * INTO r FROM public.wallet_refund_requests WHERE id=rid FOR UPDATE;
 SELECT * INTO i FROM public.wallet_refund_items WHERE id=p_item_id FOR UPDATE;
 SELECT * INTO t FROM public.wallet_top_ups WHERE id=i.top_up_id FOR UPDATE;
 IF p_status NOT IN ('pending','succeeded','failed') OR p_status IS NULL OR i.amount_cents IS DISTINCT FROM p_amount_cents OR t.user_id<>r.user_id OR (p_stripe_refund_id IS NOT NULL AND (p_payment_intent_id IS DISTINCT FROM t.stripe_payment_intent_id OR p_stripe_refund_id !~ '^re_')) OR (p_status='succeeded' AND p_stripe_refund_id IS NULL) THEN RAISE EXCEPTION 'Refund does not match'; END IF;
 IF i.stripe_refund_id IS NOT NULL AND i.stripe_refund_id IS DISTINCT FROM p_stripe_refund_id THEN RAISE EXCEPTION 'Refund identity does not match'; END IF;
 IF i.status<>'pending' THEN RETURN false; END IF;
 UPDATE public.wallet_refund_items SET stripe_refund_id=coalesce(p_stripe_refund_id,stripe_refund_id),status=p_status WHERE id=i.id;
 IF p_status='pending' THEN RETURN false; END IF;
 UPDATE public.wallets SET refund_hold=refund_hold-i.amount_cents::numeric/100,balance=balance-CASE WHEN p_status='succeeded' THEN i.amount_cents::numeric/100 ELSE 0 END WHERE user_id=r.user_id;
 IF p_status='succeeded' THEN
  UPDATE public.wallet_top_ups SET refunded_cents=refunded_cents+i.amount_cents WHERE id=t.id;
  INSERT INTO public.wallet_transactions(user_id,description,amount,refund_request_id) VALUES(r.user_id,'Refunded to card',-i.amount_cents::numeric/100,r.id) ON CONFLICT(refund_request_id) DO UPDATE SET amount=public.wallet_transactions.amount+EXCLUDED.amount;
 END IF;
 SELECT count(*) FILTER(WHERE status='succeeded'),count(*) FILTER(WHERE status='pending') INTO succeeded,pending FROM public.wallet_refund_items WHERE refund_request_id=r.id;
 IF pending=0 THEN UPDATE public.wallet_refund_requests SET status=CASE WHEN succeeded=0 THEN 'failed' WHEN EXISTS(SELECT 1 FROM public.wallet_refund_items WHERE refund_request_id=r.id AND status='failed') THEN 'partial' ELSE 'succeeded' END WHERE id=r.id; END IF;
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.settle_wallet_refund_item(uuid,text,text,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.settle_wallet_refund_item(uuid,text,text,integer,text) TO service_role;
CREATE FUNCTION public.wallet_summary() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public AS $$
DECLARE uid uuid:=(select auth.uid()); available numeric; held numeric; reserved numeric; refundable numeric;
BEGIN
 SELECT balance-refund_hold,refund_hold INTO available,held FROM public.wallets WHERE user_id=uid;
 SELECT coalesce(sum(greatest(e.spent_usd-round(coalesce(g.claimed,0)*(CASE e.currency WHEN 'USD' THEN 1 WHEN 'GBP' THEN 1.27 WHEN 'EUR' THEN 1.08 WHEN 'AED' THEN 0.27 WHEN 'INR' THEN 0.012 END),2),0)),0) INTO reserved FROM public.events e LEFT JOIN (SELECT event_id,sum(amount) FILTER(WHERE claimed_at IS NOT NULL) AS claimed FROM public.event_gifts GROUP BY event_id) g ON g.event_id=e.id WHERE e.user_id=uid AND e.status='confirmed' AND e.closed_at IS NULL;
 SELECT coalesce(sum(greatest(t.amount_cents-t.refunded_cents-coalesce(p.held,0),0)),0)::numeric/100 INTO refundable FROM public.wallet_top_ups t LEFT JOIN (SELECT top_up_id,sum(amount_cents) AS held FROM public.wallet_refund_items WHERE status='pending' GROUP BY top_up_id) p ON p.top_up_id=t.id WHERE t.user_id=uid AND t.status='credited';
 RETURN jsonb_build_object('available',coalesce(available,0),'reserved',reserved,'refund_hold',coalesce(held,0),'refundable',least(coalesce(available,0),refundable));
END; $$;
REVOKE ALL ON FUNCTION public.wallet_summary() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.wallet_summary() TO authenticated;
DO $$ DECLARE e record; BEGIN FOR e IN SELECT id FROM public.events WHERE status='confirmed' AND closed_at IS NULL AND NOT EXISTS(SELECT 1 FROM public.event_gifts WHERE event_id=events.id AND claimed_at IS NULL) LOOP PERFORM public.close_mystery_event_internal(e.id); END LOOP; END $$;