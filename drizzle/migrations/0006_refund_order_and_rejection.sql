ALTER TABLE public.wallet_refund_items ADD COLUMN allocation_order integer NOT NULL DEFAULT 0;
CREATE FUNCTION public.begin_wallet_refund_ordered(p_request_id uuid,p_amount_cents integer) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE rid uuid;
BEGIN
 rid:=public.begin_wallet_refund(p_request_id,p_amount_cents);
 UPDATE public.wallet_refund_items i SET allocation_order=ordered.position FROM (SELECT x.id,row_number() OVER(ORDER BY t.credited_at DESC NULLS LAST,t.created_at DESC,t.id DESC) AS position FROM public.wallet_refund_items x JOIN public.wallet_top_ups t ON t.id=x.top_up_id WHERE x.refund_request_id=rid) ordered WHERE i.id=ordered.id;
 RETURN rid;
END; $$;
REVOKE ALL ON FUNCTION public.begin_wallet_refund_ordered(uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.begin_wallet_refund_ordered(uuid,integer) TO authenticated;
CREATE FUNCTION public.reject_wallet_refund_item(p_item_id uuid,p_amount_cents integer) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 RETURN public.settle_wallet_refund_item(p_item_id,NULL,'failed',p_amount_cents,NULL);
END; $$;
REVOKE ALL ON FUNCTION public.reject_wallet_refund_item(uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reject_wallet_refund_item(uuid,integer) TO service_role;