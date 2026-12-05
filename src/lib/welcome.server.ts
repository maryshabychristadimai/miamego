import { GatewayError, streamResponse } from '@lovable.dev/ai-gateway';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { validWelcome, refreshWelcomeProgress, refreshWelcomeTime, welcomeFallback, welcomeSnapshotSchema } from './welcome';

export async function generateWelcome(userId: string, timezone: string) {
  const { data, error } = await supabaseAdmin.rpc('reserve_welcome_message', { p_user_id: userId, p_timezone: timezone });
  if (error) throw new Error('Welcome unavailable');
  const snapshot = welcomeSnapshotSchema.parse(data);
  if (!snapshot.generate) return { message: refreshWelcomeTime(refreshWelcomeProgress(snapshot.message, snapshot), snapshot.time_of_day), pending: snapshot.state === 'generating' };
  let message = welcomeFallback;
  let state: 'complete' | 'failed' = 'failed';
  try {
    const instructions = {
      none: 'Invite them warmly to plan a celebration.',
      draft: 'Gently remind them to choose gifts and confirm their draft event.',
      confirmed: `Progress only: include exactly "${snapshot.unwrapped} of ${snapshot.guests} gifts unwrapped". No invitations, reminders, next actions or promises.`,
      all_unwrapped: 'Briefly celebrate that every gift has been unwrapped. No next actions.',
      closed: 'Warmly acknowledge their celebration has closed. Do not say all gifts were unwrapped.',
    };
    const stream = await streamResponse({
      model: 'openai/gpt-6-astra', reasoning: { effort: 'low' },
      instructions: `Write one short, warm English greeting for a Mi Amego host. Maximum 20 words. At most one emoji. Plain text only. Say good ${snapshot.time_of_day}. ${instructions[snapshot.kind]} Do not address the host by a name or brand name. Do not invent facts, names, dates, amounts, gift delivery or personal information.`,
      input: 'Return only the greeting.',
    });
    let text = ''; let complete = false; let refused = false;
    for await (const event of stream) {
      if (event.type === 'response.output_text.delta') text += event.delta;
      if (event.type === 'response.refusal.delta') refused = true;
      if (event.type === 'response.completed') complete = true;
    }
    if (complete && !refused && validWelcome(text.trim(), snapshot)) { message = text.trim(); state = 'complete'; }
  } catch (err) {
    if (err instanceof GatewayError) console.warn('Welcome AI unavailable', { code: err.code, outcome: err.outcome, ids: err.ids });
    else console.warn('Welcome generation failed');
  }
  const { error: saveError } = await supabaseAdmin.from('welcome_messages').update({ message, state }).eq('id', snapshot.id).eq('user_id', userId);
  if (saveError) console.warn('Welcome cache could not be saved');
  return { message, pending: false };
}