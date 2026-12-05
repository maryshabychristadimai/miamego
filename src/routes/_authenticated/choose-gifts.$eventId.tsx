import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { ArrowRight, Shuffle, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogHeader } from '@/components/ui/dialog';
import { GiftArt } from '@/components/gift-art';
import { UnwrappedGifts } from '@/components/unwrapped-gifts';
import { CloseEvent } from '@/components/close-event';
import { CelebrationAddons } from '@/components/celebration-addons';
import { nextCelebrationStep, type CelebrationStep } from '@/lib/celebration-steps';
import { legalHead } from '@/components/legal-page';
import { hostEventOptions } from '@/lib/mystery.queries';
import { confirmEvent } from '@/lib/mystery.functions';
import { giftNames, money, perGuestAmount, suggestedGifts, surpriseGifts, eventCost, type Currency } from '@/lib/mystery';

export const Route = createFileRoute('/_authenticated/choose-gifts/$eventId')({
  head: () => legalHead('Choose gifts', 'Choose mystery gift cards for your Mi Amego guests.', '/choose-gifts'),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(hostEventOptions(params.eventId, context.user.id)),
  component: ChooseGifts,
});
function ChooseGifts() {
  const { eventId } = Route.useParams(); const { user } = Route.useRouteContext();
  const { data: event } = useSuspenseQuery({ ...hostEventOptions(eventId, user.id), refetchInterval: 5000 });
  const [gifts, setGifts] = useState<string[]>(() => suggestedGifts(event.guest_count));
  const [swap, setSwap] = useState<number | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [step, setStep] = useState<CelebrationStep>('gifts');
  const confirm = useServerFn(confirmEvent); const navigate = useNavigate(); const client = useQueryClient();
  const allowance = perGuestAmount(Number(event.total_budget), event.guest_count);
  const cost = eventCost(Number(event.total_budget), event.currency as Currency);
  const debit = cost.gifts;
  async function submit() {
    setBusy(true); setError('');
    try {
      const result = await confirm({ data: { eventId, gifts: gifts as typeof giftNames[number][] } });
      if (!result.confirmed) { setError(result.message ?? 'Please top up'); return; }
      await Promise.all([client.invalidateQueries({ queryKey: ['dashboard', user.id] }), client.invalidateQueries({ queryKey: ['host-event', user.id, eventId] })]);
      await navigate({ to: '/share/$eventId', params: { eventId } });
    } catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); } finally { setBusy(false); }
  }
  return <main className="mystery-page page-container"><Link to="/dashboard" className="back-link">← Dashboard</Link>
    <div className="mystery-heading"><div><span className="step-label">{event.closed_at ? 'Event closed' : step === 'addons' ? 'Add-ons' : step === 'confirm' ? 'Confirmation' : 'Gift selection'}</span><h1>{event.status === 'confirmed' || event.closed_at ? event.name : step === 'addons' ? 'Make it a full celebration' : step === 'confirm' ? 'Confirm event' : 'Choose gifts'}</h1><p className="page-subtitle">{event.status === 'draft' && !event.closed_at ? event.name : 'Your mystery gifts'}</p></div>{event.status === 'draft' && !event.closed_at && step === 'gifts' && <Button variant="subtle" disabled={busy} onClick={() => setGifts(surpriseGifts(event.guest_count))}><Sparkles />Surprise me</Button>}</div>
    <section className="gift-budget-band"><div><span>Per guest · budget ÷ {event.guest_count}</span><strong>{money(Number(event.total_budget) / event.guest_count, event.currency)}</strong><small>Gift card value: {money(allowance, event.currency)} each</small></div><div><span>Event total</span><strong>{money(Number(event.total_budget), event.currency)}{event.currency !== 'USD' && ` (≈ ${money(debit, 'USD')})`}</strong><small>Demo exchange rates</small></div></section>
    {event.status === 'confirmed' || event.closed_at ? <div className="payment-status">{event.closed_at ? 'This event is closed.' : 'This event is confirmed.'}{event.status === 'confirmed' && <Button asChild variant="ghost"><Link to="/share/$eventId" params={{ eventId }}>Share event<ArrowRight /></Link></Button>}</div> : <>
    {step === 'gifts' && <><div className="mystery-gift-grid">{gifts.map((name, i) => <article className="mystery-gift-card" key={i}><GiftArt name={name} /><div className="mystery-gift-copy"><span className="gift-guest-label">{event.guest_names[i] || `Guest ${i + 1}`}</span><h2>{name}</h2><p>{money(allowance, event.currency)}</p><Button variant="ghost" size="sm" disabled={busy} onClick={() => setSwap(i)}><Shuffle />Swap</Button></div></article>)}</div><div className="mystery-confirm"><Button onClick={() => setStep(nextCelebrationStep(step))}>Continue to Add-ons<ArrowRight /></Button></div></>}
    {step === 'addons' && <><CelebrationAddons /><div className="mystery-confirm"><Button variant="ghost" onClick={() => setStep('gifts')}>← Choose gifts</Button><Button onClick={() => setStep(nextCelebrationStep(step))}>Skip for now<ArrowRight /></Button></div></>}
    {step === 'confirm' && <><div className="confirmation-gifts"><h2>Chosen gifts</h2>{gifts.map((name, i) => <p key={i}>{event.guest_names[i] || `Guest ${i + 1}`} · {name} · {money(allowance, event.currency)}</p>)}</div><div className="mystery-confirm"><div className="confirmation-summary"><p>Gifts {money(cost.gifts, 'USD')} · Mi Amego service fee (5%) {money(cost.fee, 'USD')} · <strong>Total {money(cost.total, 'USD')}</strong></p><small>The total will be deducted from your wallet. The service fee is never returned or refunded; only gift credits can be.</small></div>{error && <div role="alert" className="form-error">{error}{error === 'Please top up' && <Button asChild variant="ghost"><Link to="/top-up">Top up<ArrowRight /></Link></Button>}</div>}<Button variant="ghost" disabled={busy} onClick={() => setStep('addons')}>← Add-ons</Button><Button disabled={busy} onClick={submit}>{busy ? 'Confirming…' : 'Confirm event'}<ArrowRight /></Button></div></>}
    </>}
    <CloseEvent event={event} userId={user.id} />
    {event.status === 'confirmed' && <UnwrappedGifts gifts={event.gifts} guests={event.guest_count} budget={Number(event.total_budget)} currency={event.currency} closed={Boolean(event.closed_at)} />}
    <Dialog open={swap !== null} onOpenChange={open => { if (!open) setSwap(null); }}><DialogContent><DialogHeader><DialogTitle>Swap gift</DialogTitle></DialogHeader><p className="page-subtitle">{money(allowance, event.currency)} per gift card</p><div className="swap-list">{giftNames.map(name => <Button variant="outline" key={name} onClick={() => { if (swap !== null) setGifts(current => current.map((gift, i) => i === swap ? name : gift)); setSwap(null); }}>{name}</Button>)}</div></DialogContent></Dialog>
  </main>;
}