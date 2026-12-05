import { createFileRoute, Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useState, type FormEvent } from 'react';
import { ArrowRight, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { legalHead } from '@/components/legal-page';
import { amountSchema, topUpPresets } from '@/lib/top-up';
import { createTopUpCheckout } from '@/lib/top-up.functions';

export const Route = createFileRoute('/_authenticated/top-up')({
  head: () => legalHead('Top up your wallet', 'Add USD test credits to your Mi Amego wallet with Stripe.', '/top-up'),
  component: TopUp,
});
function TopUp() {
  const checkout = useServerFn(createTopUpCheckout);
  const [selection, setSelection] = useState<string>('50');
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState<{ amount: string; id: string }>();
  const amount = selection === 'custom' ? custom : selection;
  async function pay(e: FormEvent) {
    e.preventDefault();
    const parsed = amountSchema.safeParse(amount);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Enter a valid amount.'); return; }
    setBusy(true); setError('');
    const id = attempt?.amount === amount ? attempt.id : crypto.randomUUID();
    setAttempt({ amount, id });
    try {
      const result = await checkout({ data: { amount, requestId: id } });
      window.location.assign(result.url);
    } catch (err) { setError(err instanceof Error ? err.message : 'Checkout could not be started. Please try again.'); setBusy(false); }
  }
  return <main className="top-up-page page-container">
    <Link to="/dashboard" className="back-link">← Back to dashboard</Link>
    <h1>Top up your wallet</h1><p className="page-subtitle">Wallet currency: USD</p>
    <form onSubmit={pay} className="top-up-form">
      <fieldset disabled={busy}><legend>Choose an amount</legend><div className="top-up-options">
        {topUpPresets.map(value => <Button key={value} type="button" variant={selection === String(value) ? 'default' : 'outline'} aria-pressed={selection === String(value)} onClick={() => { setSelection(String(value)); setError(''); }}>${value}</Button>)}
        <Button type="button" variant={selection === 'custom' ? 'default' : 'outline'} aria-pressed={selection === 'custom'} onClick={() => { setSelection('custom'); setError(''); }}>Custom</Button>
      </div></fieldset>
      {selection === 'custom' && <div className="form-field"><label htmlFor="custom-amount">Amount (USD)</label><Input id="custom-amount" inputMode="decimal" placeholder="5.00" value={custom} disabled={busy} onChange={e => setCustom(e.target.value)} aria-describedby="minimum-amount" /><p id="minimum-amount" className="wallet-note">Minimum $5</p></div>}
      <div className="top-up-total"><span>Total</span><strong>USD {amountSchema.safeParse(amount).success ? (Number(amount) || 0).toFixed(2) : '0.00'}</strong></div>
      <p className="test-payment-note"><CreditCard />Stripe test mode · No real money is charged.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? 'Opening Stripe…' : 'Pay with Stripe'}<ArrowRight /></Button>
    </form>
  </main>;
}