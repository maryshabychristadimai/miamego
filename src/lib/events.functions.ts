import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { eventSchema } from './event-schema';

export const saveEvent = createServerFn({ method: 'POST' })
 .middleware([requireSupabaseAuth])
 .inputValidator(eventSchema)
 .handler(async ({ data, context }) => {
  const { data: row, error } = await context.supabase.from('events').insert({ ...data, user_id: context.userId }).select('id').single();
  if (error || !row) throw new Error('Your event could not be saved. Please try again.');
  return row;
 });
export const dashboardData = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const [events, wallet, history] = await Promise.all([
  context.supabase.from('events').select('id,name,event_date,guest_count,total_budget,currency,status').eq('user_id',context.userId).order('created_at',{ascending:false}).limit(100),
  context.supabase.from('wallets').select('balance,currency').eq('user_id',context.userId).maybeSingle(),
  context.supabase.from('wallet_transactions').select('id,description,amount,created_at,original_amount,original_currency').eq('user_id',context.userId).order('created_at',{ascending:false}).limit(50),
 ]);
 if (events.error || wallet.error || history.error) throw new Error('Your dashboard could not be loaded. Please try again.');
 return { events: events.data ?? [], balance: Number(wallet.data?.balance ?? 0), history: history.data ?? [] };
});
