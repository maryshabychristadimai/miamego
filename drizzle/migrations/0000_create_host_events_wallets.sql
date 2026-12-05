CREATE TABLE public.events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
 occasion text NOT NULL CHECK (occasion IN ('Team party','Birthday','Get-together')),
 event_date date NOT NULL,
 guest_count integer NOT NULL CHECK (guest_count > 0),
 total_budget numeric(14,2) NOT NULL CHECK (total_budget > 0),
 currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD','GBP','EUR','AED','INR')),
 guest_names text[] NOT NULL DEFAULT '{}',
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.events TO authenticated;
GRANT ALL ON public.events TO service_role;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY events_owner_select ON public.events FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY events_owner_insert ON public.events FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX events_owner_created_idx ON public.events(user_id, created_at DESC);
CREATE FUNCTION public.validate_event_date() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN IF NEW.event_date <= CURRENT_DATE THEN RAISE EXCEPTION 'Choose a future event date'; END IF; RETURN NEW; END; $$;
CREATE TRIGGER events_future_date BEFORE INSERT OR UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.validate_event_date();
CREATE TABLE public.wallets (
 user_id uuid PRIMARY KEY,
 balance numeric(14,2) NOT NULL DEFAULT 0 CHECK (balance >= 0),
 currency text NOT NULL DEFAULT 'USD' CHECK (currency = 'USD')
);
GRANT SELECT ON public.wallets TO authenticated;
GRANT ALL ON public.wallets TO service_role;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
CREATE POLICY wallets_owner_select ON public.wallets FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE TABLE public.wallet_transactions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 description text NOT NULL,
 amount numeric(14,2) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.wallet_transactions TO authenticated;
GRANT ALL ON public.wallet_transactions TO service_role;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY wallet_transactions_owner_select ON public.wallet_transactions FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX wallet_transactions_owner_created_idx ON public.wallet_transactions(user_id, created_at DESC);