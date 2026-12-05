CREATE TABLE public.welcome_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, generation_day date NOT NULL,
 status_key text NOT NULL, message text NOT NULL DEFAULT 'Welcome back! Ready to plan your next celebration?',
 state text NOT NULL DEFAULT 'generating' CHECK(state IN ('generating','complete','failed')),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,generation_day,status_key)
);
GRANT SELECT ON public.welcome_messages TO authenticated;
GRANT ALL ON public.welcome_messages TO service_role;
ALTER TABLE public.welcome_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read welcome messages" ON public.welcome_messages FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE INDEX welcome_messages_owner_created ON public.welcome_messages(user_id,created_at DESC);
CREATE FUNCTION public.reserve_welcome_message(p_user_id uuid, p_timezone text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_day date; v_hour int; v_key text; v_id uuid; v_event public.events%ROWTYPE; v_count int:=0; v_row public.welcome_messages%ROWTYPE; v_kind text;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=p_timezone) THEN RAISE EXCEPTION 'Invalid timezone'; END IF;
 v_day:=(now() AT TIME ZONE p_timezone)::date; v_hour:=extract(hour FROM now() AT TIME ZONE p_timezone);
 SELECT coalesce(md5(string_agg(id::text||':'||status||':'||coalesce(closed_at::text,''),'|' ORDER BY id)),'none') INTO v_key FROM public.events WHERE user_id=p_user_id;
 SELECT * INTO v_event FROM public.events WHERE user_id=p_user_id ORDER BY CASE WHEN closed_at IS NULL AND status='confirmed' THEN 0 WHEN closed_at IS NULL AND status='draft' THEN 1 ELSE 2 END, CASE WHEN closed_at IS NULL THEN event_date END ASC, created_at DESC LIMIT 1;
 IF v_event.id IS NOT NULL THEN SELECT count(*) INTO v_count FROM public.event_gifts WHERE event_id=v_event.id AND claimed_at IS NOT NULL; END IF;
 v_kind:=CASE WHEN v_event.id IS NULL THEN 'none' WHEN v_count=v_event.guest_count THEN 'all_unwrapped' WHEN v_event.closed_at IS NOT NULL THEN 'closed' WHEN v_event.status='draft' THEN 'draft' ELSE 'confirmed' END;
 INSERT INTO public.welcome_messages(user_id,generation_day,status_key) VALUES(p_user_id,v_day,v_key) ON CONFLICT DO NOTHING RETURNING id INTO v_id;
 SELECT * INTO v_row FROM public.welcome_messages WHERE user_id=p_user_id AND generation_day=v_day AND status_key=v_key;
 RETURN jsonb_build_object('id',v_row.id,'generate',v_id IS NOT NULL,'message',v_row.message,'state',v_row.state,'day',v_day,'kind',v_kind,'unwrapped',v_count,'guests',coalesce(v_event.guest_count,0),'time_of_day',CASE WHEN v_hour<12 THEN 'morning' WHEN v_hour<17 THEN 'afternoon' ELSE 'evening' END);
END $$;
REVOKE EXECUTE ON FUNCTION public.reserve_welcome_message(uuid,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_welcome_message(uuid,text) TO service_role;