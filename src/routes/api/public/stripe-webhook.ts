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
      if (event.livemode || event.type !== 'checkout.session.completed') return Response.json({ received: true });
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
      return Response.json({ received: true });
    },
  } },
});