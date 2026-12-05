import { createFileRoute } from '@tanstack/react-router';
import { paidTopUpSchema } from '@/lib/top-up';

export const Route = createFileRoute('/api/public/stripe-webhook')({
  server: { handlers: {
    POST: async ({ request }) => {
      const signature = request.headers.get('stripe-signature');
      if (!signature) return new Response('Missing signature', { status: 400 });
      const secret = process.env['STRIPE_WEBHOOK_SECRET'];
      if (!secret) return new Response('Webhook not configured', { status: 503 });
      const { testStripe } = await import('@/lib/stripe.server');
      const { default: Stripe } = await import('stripe');
      let event;
      try {
        const raw = await request.text();
        if (raw.length > 1048576) return new Response('Payload too large', { status: 413 });
        event = await testStripe().webhooks.constructEventAsync(raw, signature, secret, undefined, Stripe.createSubtleCryptoProvider());
      } catch { return new Response('Invalid signature', { status: 400 }); }
      if (event.livemode) return Response.json({ received: true });
      if (event.type === 'refund.created' || event.type === 'refund.updated' || event.type === 'refund.failed') {
        try { const { settleStripeRefund } = await import('@/lib/refunds.server'); await settleStripeRefund(event.data.object); }
        catch { return new Response('Refund confirmation could not be saved; retry delivery', { status: 500 }); }
        return Response.json({ received: true });
      }
      if (event.type !== 'checkout.session.completed') return Response.json({ received: true });
      const session = paidTopUpSchema.safeParse(event.data.object);
      if (!session.success) return Response.json({ received: true });
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const { error } = await supabaseAdmin.rpc('credit_stripe_top_up', {
        p_top_up_id: session.data.metadata.top_up_id,
        p_user_id: session.data.metadata.user_id,
        p_session_id: session.data.id,
        p_amount_cents: session.data.amount_total,
        p_currency: session.data.currency,
      });
      if (error) return new Response('Payment confirmation could not be saved; retry delivery', { status: 500 });
      const paymentIntent = 'payment_intent' in event.data.object ? event.data.object.payment_intent : null;
      const paymentIntentId = typeof paymentIntent === 'string' ? paymentIntent : paymentIntent?.id;
      if (paymentIntentId) {
        const { error: saveError } = await supabaseAdmin.from('wallet_top_ups').update({ stripe_payment_intent_id: paymentIntentId }).eq('id', session.data.metadata.top_up_id).eq('user_id', session.data.metadata.user_id).eq('stripe_session_id', session.data.id);
        if (saveError) return new Response('Payment details could not be saved; retry delivery', { status: 500 });
      }
      return Response.json({ received: true });
    },
  } },
});