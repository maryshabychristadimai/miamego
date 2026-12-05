import { describe, expect, it } from 'vitest';
import { refundAmount, refundAllocations, returnedGiftCredits } from '@/lib/refunds';

describe('Wallet refund and return rules', () => {
  it('accepts partial refunds down to one cent', () => { expect(refundAmount.parse('0.01')).toBe(1); expect(refundAmount.parse('12.34')).toBe(1234); expect(refundAmount.safeParse('0').success).toBe(false); });
  it('refunds the newest payment first and partially uses older payments', () => { expect(refundAllocations(7000,[{id:'newest',paid:5000,refunded:1000},{id:'older',paid:10000,refunded:0}])).toEqual([{id:'newest',amount:4000},{id:'older',amount:3000}]); });
  it('never exceeds what was originally paid minus prior refunds', () => { expect(()=>refundAllocations(4001,[{id:'payment',paid:5000,refunded:1000}])).toThrow(); });
  it('returns only unused gifts, excluding the $10 fee on $200 gifts', () => { expect(returnedGiftCredits(200,120,200,1)).toEqual({original:80,usd:80}); });
  it('returns INR 80 as USD 0.96 at the demo rate', () => { expect(returnedGiftCredits(200,120,2.4,0.012)).toEqual({original:80,usd:0.96}); });
  it('returns no gift credits after every gift is picked', () => { expect(returnedGiftCredits(200,200,200,1)).toEqual({original:0,usd:0}); });
});