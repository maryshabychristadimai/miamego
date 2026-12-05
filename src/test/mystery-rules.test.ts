import { describe, expect, it } from 'vitest';
import { usdBudget, perGuestAmount, suggestedGifts, surpriseGifts, giftNames, guestIdentity, confirmationSchema, eventCost, unwrapSummary } from '@/lib/mystery';

describe('Mystery gift rules', () => {
  it('adds a 5% fee to $200 of gifts for a $210 total', () => { expect(eventCost(200, 'USD')).toEqual({ gifts: 200, fee: 10, total: 210 }); });
  it('applies the fee after demo conversion and rounds to cents', () => { expect(eventCost(2500, 'INR')).toEqual({ gifts: 30, fee: 1.5, total: 31.5 }); expect(eventCost(0.1, 'USD').fee).toBe(0.01); });
  it('counts only unwrapped gift credits, excluding the fee', () => {
    const gifts = Array.from({ length: 5 }, (_, i) => ({ box_number: i + 1, gift_name: giftNames[0], amount: 40, currency: 'USD', guest_name: null, guest_email: null, claimed_at: i < 3 ? '2026-12-05T07:00:00Z' : null }));
    expect(unwrapSummary(gifts)).toEqual({ count: 3, value: 120 });
  });
  it('converts GBP at 1.27 USD', () => { expect(usdBudget(100, 'GBP')).toBe(127); });
  it('converts EUR at 1.08 USD', () => { expect(usdBudget(100, 'EUR')).toBe(108); });
  it('converts AED at 0.27 USD', () => { expect(usdBudget(100, 'AED')).toBe(27); });
  it('converts INR at 0.012 USD', () => { expect(usdBudget(2500, 'INR')).toBe(30); });
  it('does not convert USD', () => { expect(usdBudget(90, 'USD')).toBe(90); });
  it('keeps each gift within budget divided by guests', () => { expect(perGuestAmount(100, 3)).toBe(33.33); expect(perGuestAmount(2500, 5)).toBe(500); expect(perGuestAmount(0.01, 3)).toBe(0); });
  it('suggests one gift per guest', () => { expect(suggestedGifts(7)).toHaveLength(7); expect(suggestedGifts(2)).toEqual(['Online shopping gift card', 'Coffee shop gift card']); });
  it('surprises every guest with a supported generic gift', () => { const gifts = surpriseGifts(12); expect(gifts).toHaveLength(12); for (const gift of gifts) expect(giftNames).toContain(gift); });
  it('rejects gift names outside the generic catalog', () => { expect(confirmationSchema.safeParse({ eventId: '12345678-1234-4123-8123-123456789012', gifts: ['Unknown retailer gift card'] }).success).toBe(false); });
  it('requires a name and valid email', () => { expect(guestIdentity.safeParse({ name: '', email: 'friend@example.com' }).success).toBe(false); expect(guestIdentity.safeParse({ name: 'Friend', email: 'not-an-email' }).success).toBe(false); });
  it('normalizes email case for the one-pick rule', () => { expect(guestIdentity.parse({ name: 'Friend', email: 'FRIEND@example.com' }).email).toBe('friend@example.com'); });
});