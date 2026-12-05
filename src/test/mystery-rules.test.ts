import { describe, expect, it } from 'vitest';
import { usdBudget, perGuestAmount, suggestedGifts, surpriseGifts, giftNames, guestIdentity, confirmationSchema } from '@/lib/mystery';

describe('Mystery gift rules', () => {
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