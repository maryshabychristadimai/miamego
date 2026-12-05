import { useState } from 'react';
import { Bell, CalendarDays, Check, SprayCan, Utensils } from 'lucide-react';
import { Button } from '@/components/ui/button';

const addons = [
  { name: 'Event management', description: 'We plan it with you.', icon: CalendarDays },
  { name: 'Catering', description: 'Food and drinks for your group.', icon: Utensils },
  { name: 'Housekeeping', description: 'Set-up and clean-up.', icon: SprayCan },
];
export function CelebrationAddons() {
  const [notified, setNotified] = useState<string[]>([]);
  return <section className="addons-section"><div className="services-grid">{addons.map(({ name, description, icon: Icon }) => <article className="service-card addon-card" key={name}><Icon className="service-icon" /><div><span className="coming-soon">Coming soon</span><h3>{name}</h3><p>{description}</p>{notified.includes(name) ? <p className="notification" role="status"><Check />Thanks! We'll let you know.</p> : <Button variant="subtle" className="notify-button" aria-label={`Notify me about ${name.toLowerCase()}`} onClick={() => setNotified(current => [...current, name])}><Bell />Notify me</Button>}</div></article>)}</div><p className="addons-note">Add-ons are charged separately from your gift budget and paid from your wallet. Prices include applicable local taxes, shown before you confirm.</p></section>;
}