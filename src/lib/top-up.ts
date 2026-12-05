import { z } from 'zod';

export const topUpPresets = [50, 100, 200] as const;
export const amountSchema = z.string().trim().regex(/^\d{1,6}(\.\d{1,2})?$/, 'Enter a USD amount with up to two decimal places.')
  .transform(value => Math.round(Number(value) * 100))
  .pipe(z.number().int().min(500, 'The minimum top-up is $5.').max(99999999, 'The maximum top-up is $999,999.99.'));
export const checkoutInput = z.object({ amount: amountSchema, requestId: z.uuid() });
export const sessionInput = z.object({ sessionId: z.string().regex(/^cs_test_[A-Za-z0-9]+$/).max(255) });
export function paymentSearch(input: Record<string, unknown>): { payment?: 'success' | 'cancelled'; session_id?: string } {
  const result: { payment?: 'success' | 'cancelled'; session_id?: string } = {};
  if (input['payment'] === 'success' || input['payment'] === 'cancelled') result.payment = input['payment'];
  if (typeof input['session_id'] === 'string' && sessionInput.safeParse({ sessionId: input['session_id'] }).success) result.session_id = input['session_id'];
  return result;
}

export const paidTopUpSchema = z.object({
  id: z.string().regex(/^cs_test_[A-Za-z0-9]+$/).max(255),
  mode: z.literal('payment'),
  status: z.literal('complete'),
  payment_status: z.literal('paid'),
  livemode: z.literal(false),
  currency: z.literal('usd'),
  amount_total: z.number().int().min(500).max(99999999),
  metadata: z.object({ top_up_id: z.uuid(), user_id: z.uuid() }),
});