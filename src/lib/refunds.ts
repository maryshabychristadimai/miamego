import { z } from 'zod';

export const refundAmount = z.string().trim().regex(/^\d{1,6}(\.\d{1,2})?$/, 'Enter a USD amount with up to two decimal places.')
  .transform(value => Math.round(Number(value) * 100)).pipe(z.number().int().min(1, 'Enter at least $0.01.').max(99999999));
export const refundInput = z.object({ requestId: z.uuid(), amount: refundAmount });
export const resumeRefundInput = z.object({ requestId: z.uuid() });
export const walletSummarySchema = z.object({ available: z.number(), reserved: z.number(), refund_hold: z.number(), refundable: z.number() });
export function refundAllocations(amount: number, payments: { id: string; paid: number; refunded: number }[]) {
  let remaining = amount;
  const allocations = payments.flatMap(payment => {
    const cents = Math.min(remaining, Math.max(0, payment.paid - payment.refunded));
    remaining -= cents;
    return cents > 0 ? [{ id: payment.id, amount: cents }] : [];
  });
  if (remaining > 0) throw new Error('Refund exceeds original card payments.');
  return allocations;
}
export function returnedGiftCredits(budget: number, pickedValue: number, spentUsd: number, rate: number) {
  return { original: Math.max(0, Math.round((budget - pickedValue) * 100) / 100), usd: Math.max(0, Math.round((spentUsd - Math.round(pickedValue * rate * 100) / 100) * 100) / 100) };
}