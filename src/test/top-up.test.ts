import { describe, expect, it } from 'vitest';
import { amountSchema, paidTopUpSchema, paymentSearch, topUpPresets } from '@/lib/top-up';

const paid = {
  id: 'cs_test_payment123', mode: 'payment', status: 'complete', payment_status: 'paid', livemode: false,
  currency: 'usd', amount_total: 5000,
  metadata: { top_up_id: '12345678-1234-4123-8123-123456789012', user_id: '87654321-4321-4321-8321-210987654321' },
};
describe('Wallet top-up rules', () => {
  it('offers $50, $100 and $200', () => { expect(topUpPresets).toEqual([50, 100, 200]); });
  it('requires at least $5', () => { expect(amountSchema.parse('5')).toBe(500); expect(amountSchema.safeParse('4.99').success).toBe(false); });
  it('uses exact USD cents', () => { expect(amountSchema.parse('100.25')).toBe(10025); expect(amountSchema.safeParse('5.001').success).toBe(false); });
  it('rejects invalid custom amounts', () => { for (const value of ['', '-5', 'NaN', '1e3', '1000000']) expect(amountSchema.safeParse(value).success).toBe(false); });
  it('accepts a confirmed completed test payment', () => { expect(paidTopUpSchema.parse(paid).amount_total).toBe(5000); });
  it('never credits unpaid or failed payments', () => { for (const payment_status of ['unpaid', 'no_payment_required', 'failed']) expect(paidTopUpSchema.safeParse({ ...paid, payment_status }).success).toBe(false); });
  it('never credits cancelled or open sessions', () => { for (const status of ['expired', 'open']) expect(paidTopUpSchema.safeParse({ ...paid, status }).success).toBe(false); });
  it('allows only USD wallet credits', () => { expect(paidTopUpSchema.safeParse({ ...paid, currency: 'eur' }).success).toBe(false); });
  it('never credits live payments in this test wallet', () => { expect(paidTopUpSchema.safeParse({ ...paid, livemode: true }).success).toBe(false); });
  it('requires a valid owner and top-up reference', () => { expect(paidTopUpSchema.safeParse({ ...paid, metadata: {} }).success).toBe(false); });
  it('does not trust a success URL as payment proof', () => { expect(paymentSearch({ payment: 'success', session_id: 'fake' }).session_id).toBeUndefined(); });
});