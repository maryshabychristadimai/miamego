CREATE FUNCTION public.guard_event_financial_fields() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF current_user IN ('authenticated','anon') THEN
  IF TG_OP='INSERT' THEN
   IF NEW.status<>'draft' OR NEW.spent_usd IS NOT NULL OR NEW.confirmed_at IS NOT NULL OR NEW.service_fee_usd<>0 OR NEW.closed_at IS NOT NULL OR NEW.returned_usd<>0 THEN RAISE EXCEPTION 'Event financial fields are managed by Mi Amego'; END IF;
  ELSE
   IF NEW.status IS DISTINCT FROM OLD.status OR NEW.spent_usd IS DISTINCT FROM OLD.spent_usd OR NEW.confirmed_at IS DISTINCT FROM OLD.confirmed_at OR NEW.service_fee_usd IS DISTINCT FROM OLD.service_fee_usd OR NEW.closed_at IS DISTINCT FROM OLD.closed_at OR NEW.returned_usd IS DISTINCT FROM OLD.returned_usd OR OLD.status='confirmed' OR OLD.closed_at IS NOT NULL THEN RAISE EXCEPTION 'Event financial fields are managed by Mi Amego'; END IF;
  END IF;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER events_guard_financial_fields BEFORE INSERT OR UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.guard_event_financial_fields();
CREATE OR REPLACE FUNCTION public.close_mystery_event_internal(p_event_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.events%ROWTYPE; original_return numeric; usd_return numeric; claimed_original numeric; rate numeric;
BEGIN
 SELECT * INTO e FROM public.events WHERE id=p_event_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Event not found'; END IF;
 IF e.closed_at IS NOT NULL THEN RETURN jsonb_build_object('closed',true,'returned',e.returned_usd); END IF;
 usd_return:=0;
 IF e.status='confirmed' THEN
  IF NOT EXISTS(SELECT 1 FROM public.wallet_transactions WHERE event_id=e.id AND user_id=e.user_id AND amount=-e.spent_usd AND original_amount=e.total_budget AND original_currency=e.currency) THEN RAISE EXCEPTION 'Event gift funding could not be verified'; END IF;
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