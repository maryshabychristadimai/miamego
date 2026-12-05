CREATE TABLE public.wallet_top_ups (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL,
 amount_cents integer NOT NULL CHECK (amount_cents BETWEEN 500 AND 99999999),
 currency text NOT NULL DEFAULT 'usd' CHECK (currency = 'usd'),
 stripe_session_id text UNIQUE,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','credited')),
 created_at timestamptz NOT NULL DEFAULT now(),
 credited_at timestamptz
);
GRANT SELECT ON public.wallet_top_ups TO authenticated;
GRANT ALL ON public.wallet_top_ups TO service_role;
ALTER TABLE public.wallet_top_ups ENABLE ROW LEVEL SECURITY;
CREATE POLICY wallet_top_ups_owner_select ON public.wallet_top_ups FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX wallet_top_ups_owner_created_idx ON public.wallet_top_ups(user_id, created_at DESC);
ALTER TABLE public.wallet_transactions ADD COLUMN stripe_session_id text;
CREATE UNIQUE INDEX wallet_transactions_stripe_session_idx ON public.wallet_transactions(stripe_session_id) WHERE stripe_session_id IS NOT NULL;
CREATE FUNCTION public.credit_stripe_top_up(p_top_up_id uuid, p_user_id uuid, p_session_id text, p_amount_cents integer, p_currency text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE top_up public.wallet_top_ups%ROWTYPE;
BEGIN
 SELECT * INTO top_up FROM public.wallet_top_ups WHERE id = p_top_up_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown top-up'; END IF;
 IF top_up.user_id <> p_user_id OR top_up.amount_cents <> p_amount_cents OR p_currency <> 'usd' OR top_up.stripe_session_id IS DISTINCT FROM p_session_id THEN
  RAISE EXCEPTION 'Payment does not match top-up';
 END IF;
 IF top_up.status = 'credited' THEN RETURN false; END IF;
 INSERT INTO public.wallet_transactions(user_id, description, amount, stripe_session_id)
 VALUES(top_up.user_id, 'Top up via Stripe', top_up.amount_cents::numeric / 100, p_session_id);
 INSERT INTO public.wallets(user_id, balance, currency) VALUES(top_up.user_id, top_up.amount_cents::numeric / 100, 'USD')
 ON CONFLICT(user_id) DO UPDATE SET balance = public.wallets.balance + EXCLUDED.balance;
 UPDATE public.wallet_top_ups SET status = 'credited', credited_at = now() WHERE id = top_up.id;
 RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.credit_stripe_top_up(uuid,uuid,text,integer,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_stripe_top_up(uuid,uuid,text,integer,text) TO service_role;