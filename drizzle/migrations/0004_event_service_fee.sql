ALTER TABLE public.events ADD COLUMN service_fee_usd numeric(14,2) NOT NULL DEFAULT 0 CHECK (service_fee_usd >= 0);
COMMENT ON COLUMN public.events.spent_usd IS 'Gift credits in USD, excluding the non-refundable service fee.';
COMMENT ON COLUMN public.events.service_fee_usd IS 'Non-refundable service fee; never included in gift-credit returns or refunds.';
ALTER TABLE public.wallet_transactions ADD COLUMN service_fee_event_id uuid REFERENCES public.events(id);
CREATE UNIQUE INDEX wallet_transactions_service_fee_event_idx ON public.wallet_transactions(service_fee_event_id) WHERE service_fee_event_id IS NOT NULL;
COMMENT ON COLUMN public.wallet_transactions.service_fee_event_id IS 'Identifies non-refundable service fee debits separately from refundable gift credit debits.';
CREATE OR REPLACE FUNCTION public.confirm_mystery_event(p_event_id uuid, p_gift_names text[]) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.events%ROWTYPE; debit numeric; fee numeric; total numeric; available numeric; rate numeric;
BEGIN
 SELECT * INTO e FROM public.events WHERE id=p_event_id AND user_id=(select auth.uid()) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
 IF e.status='confirmed' THEN RETURN jsonb_build_object('confirmed',true,'token',e.share_token); END IF;
 IF cardinality(p_gift_names) IS DISTINCT FROM e.guest_count OR EXISTS(SELECT 1 FROM unnest(p_gift_names) n WHERE n IS NULL OR n NOT IN ('Online shopping gift card','Coffee shop gift card','E-book gift card','Music streaming gift card','Wellness gift card')) THEN RAISE EXCEPTION 'Choose one gift per guest'; END IF;
 rate := CASE e.currency WHEN 'USD' THEN 1 WHEN 'GBP' THEN 1.27 WHEN 'EUR' THEN 1.08 WHEN 'AED' THEN 0.27 WHEN 'INR' THEN 0.012 END;
 debit := round(e.total_budget * rate,2); fee := round(debit * 0.05,2); total := debit + fee;
 SELECT balance INTO available FROM public.wallets WHERE user_id=e.user_id FOR UPDATE;
 IF coalesce(available,0) < total THEN RETURN jsonb_build_object('confirmed',false,'message','Please top up'); END IF;
 UPDATE public.wallets SET balance=balance-total WHERE user_id=e.user_id;
 INSERT INTO public.wallet_transactions(user_id,description,amount,event_id,original_amount,original_currency) VALUES(e.user_id,'Event: '||e.name,-debit,e.id,e.total_budget,e.currency);
 INSERT INTO public.wallet_transactions(user_id,description,amount,service_fee_event_id) VALUES(e.user_id,'Service fee: '||e.name,-fee,e.id);
 INSERT INTO public.event_gifts(event_id,box_number,gift_name,amount,currency)
 SELECT e.id,row_number() OVER(),gift_name,floor(e.total_budget*100/e.guest_count)/100,e.currency FROM (SELECT n AS gift_name FROM unnest(p_gift_names) n ORDER BY random()) shuffled;
 UPDATE public.events SET status='confirmed',spent_usd=debit,service_fee_usd=fee,confirmed_at=now() WHERE id=e.id;
 RETURN jsonb_build_object('confirmed',true,'token',e.share_token);
END; $$;
REVOKE ALL ON FUNCTION public.confirm_mystery_event(uuid,text[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.confirm_mystery_event(uuid,text[]) TO authenticated;