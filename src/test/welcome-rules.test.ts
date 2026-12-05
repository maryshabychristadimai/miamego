import { describe, expect, it } from 'vitest';
import { validWelcome, refreshWelcomeProgress, refreshWelcomeTime } from '@/lib/welcome';
import { nextCelebrationStep } from '@/lib/celebration-steps';

const snapshot = { kind: 'none', time_of_day: 'morning', unwrapped: 0, guests: 0 } as const;
describe('Welcome and celebration rules', () => {
  it('requires Add-ons between gifts and confirmation', () => { expect(nextCelebrationStep('gifts')).toBe('addons'); expect(nextCelebrationStep('addons')).toBe('confirm'); });
  it('accepts 20 words but rejects 21', () => { expect(validWelcome('morning ' + Array(19).fill('hello').join(' '), snapshot)).toBe(true); expect(validWelcome('morning ' + Array(20).fill('hello').join(' '), snapshot)).toBe(false); });
  it('allows at most one emoji', () => { expect(validWelcome('Good morning 👋🏽', snapshot)).toBe(true); expect(validWelcome('Good morning 👋 🎉', snapshot)).toBe(false); expect(validWelcome('Good morning 🇮🇳 🇬🇧', snapshot)).toBe(false); });
  it('requires the supplied time of day', () => { expect(validWelcome('Good evening, welcome back!', { ...snapshot, time_of_day: 'evening' })).toBe(true); expect(validWelcome('Good morning!', { ...snapshot, time_of_day: 'evening' })).toBe(false); });
  it('requires accurate confirmed progress without a planning prompt', () => {
    const confirmed = { ...snapshot, kind: 'confirmed', unwrapped: 2, guests: 5 } as const;
    expect(validWelcome('Good morning! 2 of 5 gifts unwrapped.', confirmed)).toBe(true);
    expect(validWelcome('Good morning! 3 of 5 gifts unwrapped.', confirmed)).toBe(false);
    expect(validWelcome('Good morning! 2 of 5 gifts unwrapped. Plan another celebration!', confirmed)).toBe(false);
  });
  it('refreshes progress without generating another message', () => {
    expect(refreshWelcomeProgress('Good morning! 0 of 5 gifts unwrapped.', { kind: 'confirmed', unwrapped: 2, guests: 5 })).toBe('Good morning! 2 of 5 gifts unwrapped.');
  });
  it('updates the time of day without regenerating a daily greeting', () => {
    expect(refreshWelcomeTime('Good morning! 2 of 5 gifts unwrapped.', 'evening')).toBe('Good evening! 2 of 5 gifts unwrapped.');
  });
});