import { money, unwrapSummary, type HostGift } from '@/lib/mystery';

export function UnwrappedGifts({ gifts, guests, budget, currency, closed = false }: { gifts: HostGift[]; guests: number; budget: number; currency: string; closed?: boolean }) {
  const summary = unwrapSummary(gifts);
  return <section className="unwrapped-section" aria-labelledby="unwrapped-heading">
    <h2 id="unwrapped-heading">Unwrapped gifts</h2>
    <p className="page-subtitle" role="status">{summary.count} of {guests} gifts unwrapped · {money(summary.value, currency)} of {money(budget, currency)}</p>
    <ol className="unwrapped-list">{gifts.map(gift => <li key={gift.box_number}>
      <span className="unwrap-number">{gift.box_number}</span>
      {gift.claimed_at ? <><div className="unwrap-details"><h3>{gift.gift_name}</h3><p>{gift.guest_name}</p><a href={`mailto:${gift.guest_email}`}>{gift.guest_email}</a><time dateTime={gift.claimed_at}>{new Date(gift.claimed_at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</time></div><strong className="unwrap-value">{money(Number(gift.amount), gift.currency)}</strong></> : <p className="unwrap-pending">{closed ? 'Not unwrapped · credit returned to your wallet' : 'Not unwrapped yet'}</p>}
    </li>)}</ol>
  </section>;
}