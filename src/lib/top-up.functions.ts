import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { checkoutInput, sessionInput } from './top-up';

export const createTopUpCheckout = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth]).inputValidator(checkoutInput)
  .handler(async ({ data, context }) => {
    const { getRequest } = await import('@tanstack/react-start/server');
    const request = getRequest();
    const origin = request.headers.get('origin') ?? new URL(request.url).origin;
    const allowed = ['http://localhost:8080', 'https://miamego.lovable.app', 'https://id-preview--2ed72781-66ba-4eb0-b9c7-44496b46d984.lovable.app', 'https://project--2ed72781-66ba-4eb0-b9c7-44496b46d984.lovable.app', 'https://project--2ed72781-66ba-4eb0-b9c7-44496b46d984-dev.lovable.app'];
    if (!allowed.includes(origin)) throw new Error('Please open Mi Amego to start a top-up.');
    const { testStripe } = await import('./stripe.server');
    const stripe = testStripe();
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error: insertError } = await supabaseAdmin.from('wallet_top_ups').upsert({ id: data.requestId, user_id: context.userId, amount_cents: data.amount }, { onConflict: 'id', ignoreDuplicates: true });
    if (insertError) throw new Error('Your top-up could not be started. Please try again.');
    const { data: topUp, error } = await context.supabase.from('wallet_top_ups').select('id,amount_cents,stripe_session_id,status').eq('id', data.requestId).eq('user_id', context.userId).single();
    if (error || !topUp || topUp.amount_cents !== data.amount || topUp.status !== 'pending') throw new Error('Please start a new top-up.');
    const session = topUp.stripe_session_id
      ? await stripe.checkout.sessions.retrieve(topUp.stripe_session_id)
      : await stripe.checkout.sessions.create({
          mode: 'payment', payment_method_types: ['card'],
          client_reference_id: context.userId,
          metadata: { top_up_id: topUp.id, user_id: context.userId },
          payment_intent_data: { metadata: { top_up_id: topUp.id, user_id: context.userId } },
          line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: topUp.amount_cents, product_data: { name: 'Mi Amego wallet top-up' } } }],
          success_url: `${origin}/dashboard?payment=success&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${origin}/dashboard?payment=cancelled`,
        }, { idempotencyKey: `wallet-top-up-${topUp.id}` });
    if (session.livemode || !session.url || session.status !== 'open') throw new Error('Please start a new test top-up.');
    const { error: saveError } = await supabaseAdmin.from('wallet_top_ups').update({ stripe_session_id: session.id }).eq('id', topUp.id).eq('user_id', context.userId).eq('status', 'pending');
    if (saveError) throw new Error('Your checkout could not be saved. Please try again.');
    return { url: session.url };
  });

export const topUpStatus = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator(sessionInput)
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from('wallet_top_ups').select('status,amount_cents').eq('user_id', context.userId).eq('stripe_session_id', data.sessionId).maybeSingle();
    if (error) throw new Error('Payment confirmation could not be checked.');
    return row;
  });