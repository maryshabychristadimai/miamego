import type Stripe from 'stripe';
import { testStripe } from './stripe.server';

export async function settleStripeRefund(refund: Stripe.Refund) {
  refund = await testStripe().refunds.retrieve(refund.id);
  const itemId = refund.metadata?.['wallet_refund_item_id'];
  const requestId = refund.metadata?.['wallet_refund_request_id'];
  if (!itemId || !requestId || refund.currency !== 'usd') return;
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: item, error } = await supabaseAdmin.from('wallet_refund_items').select('id,refund_request_id').eq('id', itemId).eq('refund_request_id', requestId).maybeSingle();
  if (error) throw new Error('Refund confirmation could not be loaded.');
  if (!item) return;
  const pi = typeof refund.payment_intent === 'string' ? refund.payment_intent : refund.payment_intent?.id ?? null;
  if (!pi) throw new Error('Refund payment is missing.');
  const payment = await testStripe().paymentIntents.retrieve(pi);
  if (payment.livemode || payment.currency !== 'usd') throw new Error('Only USD test refunds are allowed.');
  const status = refund.status === 'succeeded' ? 'succeeded' : refund.status === 'failed' || refund.status === 'canceled' ? 'failed' : 'pending';
  const { error: settleError } = await supabaseAdmin.rpc('settle_wallet_refund_item', { p_item_id: item.id, p_stripe_refund_id: refund.id, p_status: status, p_amount_cents: refund.amount, p_payment_intent_id: pi ?? '' });
  if (settleError) throw new Error('Refund confirmation could not be saved.');
}

// Called only after the authenticated wrapper verifies request ownership.
export async function processWalletRefund(requestId: string, userId: string) {
  const stripe = testStripe();
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: request, error } = await supabaseAdmin.from('wallet_refund_requests').select('id,user_id,status,created_at').eq('id', requestId).eq('user_id', userId).single();
  if (error || !request) throw new Error('This refund is not available.');
  if (request.status !== 'pending') return;
  const { data: items, error: itemsError } = await supabaseAdmin.from('wallet_refund_items').select('id,top_up_id,amount_cents,stripe_refund_id,created_at').eq('refund_request_id', request.id).eq('status', 'pending').order('allocation_order').order('id').limit(10);
  if (itemsError) throw new Error('Your refund could not be loaded.');
  for (const item of items ?? []) {
    try {
      const { data: topUp, error: topError } = await supabaseAdmin.from('wallet_top_ups').select('id,user_id,amount_cents,stripe_session_id,stripe_payment_intent_id').eq('id', item.top_up_id).eq('user_id', userId).single();
      if (topError || !topUp?.stripe_session_id) throw new Error('Original payment is not available.');
      let pi = topUp.stripe_payment_intent_id;
      if (!pi) {
        const session = await stripe.checkout.sessions.retrieve(topUp.stripe_session_id);
        pi = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null;
        if (session.livemode || session.payment_status !== 'paid' || session.currency !== 'usd' || session.amount_total !== topUp.amount_cents || session.metadata?.['user_id'] !== userId || session.metadata?.['top_up_id'] !== topUp.id || !pi) throw new Error('Original test payment could not be verified.');
        const { error: saveError } = await supabaseAdmin.from('wallet_top_ups').update({ stripe_payment_intent_id: pi }).eq('id', topUp.id).eq('user_id', userId);
        if (saveError) throw new Error('Original payment could not be saved.');
      }
      const payment = await stripe.paymentIntents.retrieve(pi);
      if (payment.livemode || payment.currency !== 'usd' || payment.status !== 'succeeded' || payment.amount_received !== topUp.amount_cents) throw new Error('Original test payment could not be verified.');
      if (payment.metadata['user_id'] && (payment.metadata['user_id'] !== userId || payment.metadata['top_up_id'] !== topUp.id)) throw new Error('Original payment ownership does not match.');
      let refund: Stripe.Refund | undefined;
      if (item.stripe_refund_id) refund = await stripe.refunds.retrieve(item.stripe_refund_id);
      else {
        // Recover a successful provider call whose response was lost before it was saved.
        for await (const prior of stripe.refunds.list({ payment_intent: pi, limit: 100 })) {
          if (prior.metadata?.['wallet_refund_item_id'] === item.id) { refund = prior; break; }
          if (prior.created * 1000 < new Date(item.created_at).getTime() - 60000) break;
        }
        // Never recreate an uncertain request after Stripe's idempotency retention window.
        if (!refund && Date.now() - new Date(item.created_at).getTime() > 23 * 60 * 60 * 1000) throw new Error('Payment reconciliation is still pending.');
        if (!refund) refund = await stripe.refunds.create({ payment_intent: pi, amount: item.amount_cents, metadata: { wallet_refund_item_id: item.id, wallet_refund_request_id: request.id, user_id: userId } }, { idempotencyKey: `wallet-refund-${item.id}` });
      }
      await settleStripeRefund(refund);
    } catch (error) {
      // Only a definitive rejection releases the reservation. A network timeout may have paid out.
      if (error && typeof error === 'object' && 'type' in error && (error.type === 'StripeInvalidRequestError' || error.type === 'StripeCardError' || error.type === 'StripePermissionError')) {
        const { error: failure } = await supabaseAdmin.rpc('reject_wallet_refund_item', { p_item_id: item.id, p_amount_cents: item.amount_cents });
        if (failure) throw new Error('Refund processing is pending. Please resume it.');
      } else {
        console.error('Wallet refund processing paused', error instanceof Error ? error.message : 'Payment request failed');
        throw new Error('Refund processing is pending. Please resume it; your request will not be sent twice.');
      }
    }
  }
}