import { z } from 'zod';
import { currencies } from './planner';

export const demoRates = { USD: 1, GBP: 1.27, EUR: 1.08, AED: 0.27, INR: 0.012 } as const;
export type Currency = keyof typeof demoRates;
export const giftNames = ['Online shopping gift card', 'Coffee shop gift card', 'E-book gift card', 'Music streaming gift card', 'Wellness gift card'] as const;
export const eventIdSchema = z.object({ eventId: z.uuid() });
export const confirmationSchema = eventIdSchema.extend({ gifts: z.array(z.enum(giftNames)).min(1).max(1000000) });
export const gameInput = z.object({ token: z.uuid() });
export const guestIdentity = z.object({ name: z.string().trim().min(1, 'Enter your name.').max(120), email: z.email('Enter a valid email.').trim().toLowerCase().max(254) });
export const claimInput = gameInput.extend({ number: z.number().int().positive(), name: guestIdentity.shape.name, email: guestIdentity.shape.email });
export const gameSchema = z.object({ name: z.string(), total: z.number(), unwrapped: z.number(), closed: z.boolean(), boxes: z.array(z.object({ number: z.number(), taken: z.boolean() })) });
export const revealSchema = z.object({ gift_name: z.enum(giftNames), amount: z.number(), currency: z.enum(currencies), number: z.number() });
export function usdBudget(budget: number, currency: Currency) { return Math.round((budget * demoRates[currency] + Number.EPSILON) * 100) / 100; }
export function eventCost(budget: number, currency: Currency) {
  const gifts = usdBudget(budget, currency);
  const giftCents = Math.round(gifts * 100);
  const feeCents = Math.floor((giftCents * 5 + 50) / 100);
  return { gifts, fee: feeCents / 100, total: (giftCents + feeCents) / 100 };
}
export type HostGift = { box_number: number; gift_name: string; amount: number; currency: string; guest_name: string | null; guest_email: string | null; claimed_at: string | null };
export function unwrapSummary(gifts: HostGift[]) {
  const picked = gifts.filter(gift => gift.claimed_at !== null);
  return { count: picked.length, value: Math.round(picked.reduce((sum, gift) => sum + Number(gift.amount), 0) * 100) / 100 };
}
export function perGuestAmount(budget: number, guests: number) { return Math.floor((budget * 100 + Number.EPSILON) / guests) / 100; }
export function money(amount: number, currency: string) { return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount); }
export function suggestedGifts(guests: number) { return Array.from({ length: guests }, (_, i) => giftNames[i % giftNames.length] ?? giftNames[0]); }
export function surpriseGifts(guests: number) {
  return Array.from({ length: guests }, () => giftNames[Math.floor(Math.random() * giftNames.length)] ?? giftNames[0]);
}