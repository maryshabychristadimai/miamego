import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { eventIdSchema, confirmationSchema, gameInput, claimInput, gameSchema, revealSchema } from './mystery';

export const hostEvent = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator(eventIdSchema)
  .handler(async ({ data, context }) => {
    const { data: event, error } = await context.supabase.from('events').select('id,name,total_budget,currency,guest_count,guest_names,status,share_token,spent_usd,closed_at,returned_usd').eq('id', data.eventId).eq('user_id', context.userId).single();
    if (error || !event) throw new Error('This event is not available.');
    const { data: gifts, error: giftError } = await context.supabase.from('event_gifts').select('box_number,gift_name,amount,currency,guest_name,guest_email,claimed_at').eq('event_id', event.id).order('box_number').limit(1000);
    if (giftError) throw new Error('Gift progress could not be loaded.');
    return { ...event, gifts: gifts ?? [], unwrapped: gifts?.filter(gift => gift.claimed_at !== null).length ?? 0 };
  });
export const closeEvent = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(eventIdSchema).handler(async ({ context, data }) => {
  const { data: result, error } = await context.supabase.rpc('close_owner_event', { p_event_id: data.eventId });
  if (error) throw new Error('Your event could not be closed. Please try again.');
  return z.object({ closed: z.boolean(), returned: z.number() }).parse(result);
});
export const confirmEvent = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(confirmationSchema)
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc('confirm_mystery_event', { p_event_id: data.eventId, p_gift_names: data.gifts });
    if (error) throw new Error('Your event could not be confirmed. Please try again.');
    return z.object({ confirmed: z.boolean(), token: z.uuid().optional(), message: z.string().optional() }).parse(result);
  });
export const guestGame = createServerFn({ method: 'GET' }).inputValidator(gameInput).handler(async ({ data }) => {
  const { publicGameClient } = await import('./public-game.server');
  const { data: game, error } = await publicGameClient().rpc('mystery_game', { p_token: data.token });
  if (error) throw new Error('The gift game could not be loaded.');
  return game ? gameSchema.parse(game) : null;
});
export const claimGift = createServerFn({ method: 'POST' }).inputValidator(claimInput).handler(async ({ data }) => {
  const { publicGameClient } = await import('./public-game.server');
  const { data: result, error } = await publicGameClient().rpc('claim_mystery_gift', { p_token: data.token, p_box: data.number, p_name: data.name, p_email: data.email });
  if (error) throw new Error('Your gift could not be picked. Please try again.');
  const failure = z.object({ error: z.string() }).safeParse(result);
  if (failure.success) return { error: failure.data.error, gift: null };
  return { error: null, gift: revealSchema.parse(result) };
});