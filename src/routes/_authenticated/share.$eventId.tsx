import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Copy, Check, ExternalLink, Gift } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ShareQr } from '@/components/share-qr';
import { UnwrappedGifts } from '@/components/unwrapped-gifts';
import { CloseEvent } from '@/components/close-event';
import { legalHead } from '@/components/legal-page';
import { hostEventOptions } from '@/lib/mystery.queries';

export const Route = createFileRoute('/_authenticated/share/$eventId')({
  head: () => legalHead('Share your event', 'Share your Mi Amego mystery gift game with guests.', '/share'),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(hostEventOptions(params.eventId, context.user.id)),
  component: ShareEvent,
});
function ShareEvent() {
  const { eventId } = Route.useParams(); const { user } = Route.useRouteContext();
  const { data: event } = useSuspenseQuery({ ...hostEventOptions(eventId, user.id), refetchInterval: 5000 });
  const [copied, setCopied] = useState(false); const [error, setError] = useState('');
  const url = `${window.location.origin}/gift/${event.share_token}`;
  if (event.status !== 'confirmed' || !event.share_token) return <main className="mystery-page page-container"><h1>Choose gifts first</h1><Button asChild><Link to="/choose-gifts/$eventId" params={{ eventId }}>Choose gifts</Link></Button></main>;
  return <main className="share-page page-container"><Link to="/dashboard" className="back-link">← Dashboard</Link><span className="step-label">Event confirmed</span><h1>Share the surprise</h1><p className="page-subtitle">{event.name}</p><div className="unwrap-progress"><Gift /><strong>{event.unwrapped} of {event.guest_count} gifts unwrapped</strong></div>
    <div className="share-content"><ShareQr url={url} /><div className="share-link-fields"><label htmlFor="guest-link">Guest link</label><Input id="guest-link" readOnly value={url} /><div className="share-actions"><Button variant="subtle" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setError(''); } catch { setError('Select and copy the guest link above.'); } }}>{copied ? <Check /> : <Copy />}{copied ? 'Copied' : 'Copy link'}</Button><Button asChild variant="ghost"><Link to="/gift/$token" params={{ token: event.share_token }} target="_blank">Open guest page<ExternalLink /></Link></Button></div>{error && <p role="status" className="wallet-note">{error}</p>}</div></div>
    <Button asChild variant="ghost" className="view-event-link"><Link to="/choose-gifts/$eventId" params={{ eventId }}>View event<ExternalLink /></Link></Button>
    <CloseEvent event={event} userId={user.id} />
    <UnwrappedGifts gifts={event.gifts} guests={event.guest_count} budget={Number(event.total_budget)} currency={event.currency} closed={Boolean(event.closed_at)} />
    {event.unwrapped === event.guest_count && <p className="payment-status">All gifts have been unwrapped. Thanks for joining!</p>}
  </main>;
}