import Stripe from 'stripe';

export function testStripe() {
  const key = process.env['STRIPE_SECRET_KEY'];
  if (!key || (!key.startsWith('sk_test_') && !key.startsWith('rk_test_'))) throw new Error('Stripe test payments are not configured. Please try again later.');
  return new Stripe(key, { httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 2 });
}