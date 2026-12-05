import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQueryClient } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { closeEvent } from '@/lib/mystery.functions';
import { money, demoRates, type Currency, type HostGift } from '@/lib/mystery';
import { returnedGiftCredits } from '@/lib/refunds';

export function CloseEvent({ event, userId }: { event: { id: string; name: string; closed_at: string | null; returned_usd: number; total_budget: number; spent_usd: number | null; currency: string; gifts: HostGift[] }; userId: string }) {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const close = useServerFn(closeEvent); const client = useQueryClient();
  const picked = event.gifts.filter(gift => gift.claimed_at).reduce((sum, gift) => sum + Number(gift.amount), 0);
  const returned = returnedGiftCredits(Number(event.total_budget), picked, Number(event.spent_usd ?? 0), demoRates[event.currency as Currency]);
  async function submit() {
    setBusy(true); setError('');
    try { await close({ data: { eventId: event.id } }); await Promise.all([client.invalidateQueries({ queryKey: ['host-event', userId, event.id] }), client.invalidateQueries({ queryKey: ['dashboard', userId] })]); setOpen(false); }
    catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); } finally { setBusy(false); }
  }
  if (event.closed_at) return <p className="payment-status" role="status">Event closed · Returned to your wallet: {money(Number(event.returned_usd), 'USD')}</p>;
  return <div className="event-close-controls"><Button variant="outline" onClick={() => setOpen(true)}><Lock />Close event</Button><Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}><DialogContent><DialogHeader><DialogTitle>Close {event.name}?</DialogTitle></DialogHeader><p className="page-subtitle">Guests will no longer be able to unwrap gifts. Unused gift credits return to your wallet; the service fee is not returned.</p><p className="close-return">Return {money(returned.usd, 'USD')}{event.currency !== 'USD' && event.spent_usd !== null && ` (${money(returned.original, event.currency)})`}</p>{error && <p role="alert" className="form-error">{error}</p>}<Button disabled={busy} onClick={() => void submit()}><Lock />{busy ? 'Closing…' : 'Confirm close'}</Button></DialogContent></Dialog></div>;
}