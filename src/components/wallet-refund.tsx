import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQueryClient } from '@tanstack/react-query';
import { CreditCard, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { refundAmount } from '@/lib/refunds';
import { startWalletRefund, resumeWalletRefund } from '@/lib/refunds.functions';
import { money } from '@/lib/mystery';

export function WalletRefund({ userId, available, refundable, held, refund }: { userId: string; available: number; refundable: number; held: number; refund: { id: string; status: string; amount_cents: number } | null }) {
  const [open, setOpen] = useState(false); const [amount, setAmount] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const requestId = useRef<string | null>(null); const running = useRef(false);
  const start = useServerFn(startWalletRefund); const resume = useServerFn(resumeWalletRefund); const client = useQueryClient();
  const pendingId = refund?.status === 'pending' ? refund.id : null;
  async function retry(id: string) {
    if (running.current) return;
    running.current = true; setBusy(true); setError('');
    try { await resume({ data: { requestId: id } }); } catch (err) { setError(err instanceof Error ? err.message : 'Please resume your refund.'); }
    finally { await client.invalidateQueries({ queryKey: ['dashboard', userId] }); running.current = false; setBusy(false); }
  }
  useEffect(() => {
    if (!pendingId) return;
    const timer = window.setInterval(() => { void retry(pendingId); }, 5000);
    return () => window.clearInterval(timer);
  }, [pendingId]);
  async function submit() {
    const parsed = refundAmount.safeParse(amount);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Enter a refund amount.'); return; }
    if (parsed.data > Math.round(available * 100) || parsed.data > Math.round(refundable * 100)) { setError('Refund exceeds your available card-funded balance.'); return; }
    if (running.current) return;
    requestId.current ??= crypto.randomUUID(); running.current = true; setBusy(true); setError('');
    try { await start({ data: { requestId: requestId.current, amount } }); setOpen(false); }
    catch (err) { setError(err instanceof Error ? err.message : 'Your refund could not be started.'); }
    finally { await client.invalidateQueries({ queryKey: ['dashboard', userId] }); running.current = false; setBusy(false); }
  }
  return <div className="refund-controls">
    {pendingId ? <Button variant="outline" disabled={busy} onClick={() => void retry(pendingId)}><RotateCcw />{busy ? 'Processing…' : 'Resume refund'}</Button> : <Button variant="outline" disabled={refundable <= 0 || busy} onClick={() => { setOpen(true); setAmount(''); setError(''); requestId.current = null; }}><CreditCard />Refund to card</Button>}
    {held > 0 && <p className="wallet-note">{money(held, 'USD')} refund processing</p>}
    {refund?.status === 'succeeded' && <p className="wallet-note" role="status">Refunded to card: {money(refund.amount_cents / 100, 'USD')}</p>}
    {(refund?.status === 'failed' || refund?.status === 'partial') && <p className="form-error" role="status">{refund.status === 'partial' ? 'Some payments were refunded; the remaining credits are available again.' : 'Stripe could not refund this payment. Your credits are available again.'}</p>}
    {error && !open && <p className="form-error" role="alert">{error}</p>}
    <Dialog open={open} onOpenChange={value => { if (!busy) setOpen(value); }}><DialogContent><DialogHeader><DialogTitle>Refund to card</DialogTitle></DialogHeader><p className="page-subtitle">Available: {money(available, 'USD')} · Refundable to card: {money(refundable, 'USD')}</p><form className="refund-form" onSubmit={e => { e.preventDefault(); void submit(); }} noValidate><div className="form-field"><label htmlFor="refund-amount">Refund amount (USD)</label><Input id="refund-amount" inputMode="decimal" placeholder="0.00" value={amount} disabled={busy} onChange={e => { setAmount(e.target.value); requestId.current = null; }} /></div><Button variant="subtle" type="button" disabled={busy} onClick={() => { setAmount(refundable.toFixed(2)); requestId.current = null; }}>Refund all</Button><p className="wallet-note">Stripe test mode · Original cards, most recent payments first. Service fees are never refunded.</p>{error && <p className="form-error" role="alert">{error}</p>}<Button disabled={busy} type="submit"><CreditCard />{busy ? 'Processing…' : 'Confirm refund'}</Button></form></DialogContent></Dialog>
  </div>;
}