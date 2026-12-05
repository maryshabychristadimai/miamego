import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useState, type FormEvent } from 'react';
import { Gift, ArrowRight, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { GiftArt } from '@/components/gift-art';
import { legalHead } from '@/components/legal-page';
import { guestGameOptions } from '@/lib/mystery.queries';
import { claimGift } from '@/lib/mystery.functions';
import { guestIdentity, money, type revealSchema } from '@/lib/mystery';
import type { z } from 'zod';

export const Route = createFileRoute('/gift/$token')({
  head: () => legalHead('A mystery gift for you', 'Join a Mi Amego celebration and unwrap your mystery gift.', '/gift'),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(guestGameOptions(params.token)),
  component: GuestGift,
});
function GuestGift() {
  const { token } = Route.useParams(); const { data: game } = useSuspenseQuery(guestGameOptions(token));
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [joined, setJoined] = useState(false);
  const [error, setError] = useState(''); const [unwrapping, setUnwrapping] = useState<number | null>(null);
  const [gift, setGift] = useState<z.infer<typeof revealSchema> | null>(null);
  const claim = useServerFn(claimGift); const client = useQueryClient();
  function join(e: FormEvent) { e.preventDefault(); const result = guestIdentity.safeParse({ name, email }); if (!result.success) { setError(result.error.issues[0]?.message ?? 'Enter your name and a valid email.'); return; } setName(result.data.name); setEmail(result.data.email); setError(''); setJoined(true); }
  async function pick(number: number) {
    if (unwrapping !== null || gift) return;
    setUnwrapping(number); setError('');
    try {
      const result = await claim({ data: { token, number, name, email } });
      if (result.error) { setError(result.error); return; }
      await new Promise(resolve => setTimeout(resolve, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1000));
      setGift(result.gift);
    } catch (err) { setError(err instanceof Error ? err.message : 'Please try again.'); }
    finally { setUnwrapping(null); await client.invalidateQueries({ queryKey: ['guest-game', token] }); }
  }
  if (!game) return <main className="guest-game-page page-container"><h1>This gift game is not available.</h1></main>;
  const complete = game.unwrapped === game.total;
  return <main className="guest-game-page page-container"><span className="step-label">A little mystery, just for you</span><h1>{game.name}</h1><p className="page-subtitle">{game.unwrapped} of {game.total} gifts unwrapped</p>
    {gift ? <section className="gift-reveal" role="status"><span className="reveal-check"><Check />Your gift is unwrapped</span><GiftArt name={gift.gift_name} /><h2>{gift.gift_name}</h2><strong>{money(gift.amount, gift.currency)}</strong><p>Your host will send this gift card to your email.</p></section>
    : complete ? <p className="all-unwrapped" role="status">All gifts have been unwrapped. Thanks for joining!</p>
    : game.closed ? <p className="all-unwrapped" role="status">This event is closed. Thanks for joining!</p>
    : !joined ? <form className="guest-join-form" onSubmit={join} noValidate><div className="guest-gift-symbol"><Gift /></div><h2>A surprise is waiting</h2><div className="form-field"><label htmlFor="guest-name">Your name</label><Input id="guest-name" autoComplete="name" maxLength={120} value={name} onChange={e => setName(e.target.value)} /></div><div className="form-field"><label htmlFor="guest-email">Email</label><Input id="guest-email" type="email" autoComplete="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></div>{error && <p role="alert" className="form-error">{error}</p>}<Button type="submit">Choose a gift<ArrowRight /></Button></form>
    : <section className="gift-box-section"><h2>Pick your mystery number</h2>{error && <p role="alert" className="form-error">{error}</p>}<div className="gift-box-grid">{game.boxes.map(box => <Button key={box.number} variant="outline" className={`gift-box ${unwrapping === box.number ? 'is-unwrapping' : ''}`} disabled={box.taken || unwrapping !== null} onClick={() => void pick(box.number)} aria-label={`Gift box ${box.number}${box.taken ? ', taken' : ''}`}><Gift /><strong>{box.number}</strong><span>{unwrapping === box.number ? 'Unwrapping…' : box.taken ? 'Unwrapped' : 'Unwrap'}</span></Button>)}</div></section>}
    {gift && complete && <p className="all-unwrapped">All gifts have been unwrapped. Thanks for joining!</p>}
  </main>;
}