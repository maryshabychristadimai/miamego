import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { refundInput, resumeRefundInput } from './refunds';

export const startWalletRefund = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(refundInput).handler(async ({ context, data }) => {
  const { data: requestId, error } = await context.supabase.rpc('begin_wallet_refund_ordered', { p_request_id: data.requestId, p_amount_cents: data.amount });
  if (error || !requestId) throw new Error(error?.message ?? 'Your refund could not be started.');
  const { processWalletRefund } = await import('./refunds.server');
  await processWalletRefund(requestId, context.userId);
  return { requestId };
});
export const resumeWalletRefund = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(resumeRefundInput).handler(async ({ context, data }) => {
  const { data: request, error } = await context.supabase.from('wallet_refund_requests').select('id').eq('id', data.requestId).eq('user_id', context.userId).single();
  if (error || !request) throw new Error('This refund is not available.');
  const { processWalletRefund } = await import('./refunds.server');
  await processWalletRefund(request.id, context.userId);
  return { requestId: request.id };
});