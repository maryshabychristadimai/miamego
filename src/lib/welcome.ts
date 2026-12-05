import { z } from 'zod';
export const welcomeFallback = 'Welcome back! Ready to plan your next celebration?';
export const welcomeSnapshotSchema = z.object({
  id: z.uuid(), generate: z.boolean(), message: z.string(), state: z.enum(['generating', 'complete', 'failed']), day: z.string(),
  kind: z.enum(['none', 'draft', 'confirmed', 'all_unwrapped', 'closed']),
  unwrapped: z.number().int().nonnegative(), guests: z.number().int().nonnegative(), time_of_day: z.enum(['morning', 'afternoon', 'evening']),
});
export type WelcomeSnapshot = z.infer<typeof welcomeSnapshotSchema>;
export function refreshWelcomeTime(message: string, timeOfDay: WelcomeSnapshot['time_of_day']): string {
  return message.replace(/\b(morning|afternoon|evening)\b/iu, timeOfDay);
}
export function refreshWelcomeProgress(message: string, snapshot: Pick<WelcomeSnapshot, 'kind' | 'unwrapped' | 'guests'>): string {
  return snapshot.kind === 'confirmed' ? message.replace(/\d+ of \d+ gifts unwrapped/u, `${snapshot.unwrapped} of ${snapshot.guests} gifts unwrapped`) : message;
}
export function validWelcome(text: string, snapshot: Pick<WelcomeSnapshot, 'kind' | 'time_of_day' | 'unwrapped' | 'guests'>): boolean {
  const words = text.trim().split(/\s+/u);
  const emojis = [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)].filter(part => /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(part.segment));
  if (!text.trim() || words.length > 20 || emojis.length > 1 || /[\r\n<>]/u.test(text) || !text.toLowerCase().includes(snapshot.time_of_day)) return false;
  if (snapshot.kind === 'confirmed') return text.includes(`${snapshot.unwrapped} of ${snapshot.guests} gifts unwrapped`) && !/\b(plan|choose|confirm|send|buy|pay|top up|ready)\b/iu.test(text);
  return true;
}