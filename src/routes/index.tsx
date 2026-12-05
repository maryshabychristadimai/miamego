import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { format } from "date-fns";
import { ArrowLeft, ArrowRight, Bell, Cake, CalendarDays, Check, ChevronDown, Gift, Globe2, Grid2X2, HandCoins, PartyPopper, Sparkles, SprayCan, Users, Utensils, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { currencies, gifts, isFutureDate, occasions, validatePlan } from "@/lib/planner";
import tech from "@/assets/gift-tech-tile.webp.asset.json";
import coffee from "@/assets/gift-coffee-tile.webp.asset.json";
import books from "@/assets/gift-books-tile.webp.asset.json";
import plants from "@/assets/gift-plants-tile.webp.asset.json";
import wellness from "@/assets/gift-wellness-tile.webp.asset.json";
import logo from "@/assets/mi-amego-logo.svg";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Mi Amego · Thoughtful gifts, better celebrations" },
    { name: "description", content: "Plan better, never regret! Plan your celebration and discover digital gift cards for teams and friends anywhere in the world." },
    { property: "og:title", content: "Mi Amego · Thoughtful gifts, better celebrations" },
    { property: "og:description", content: "One group, one budget, thoughtful digital gifts for everyone. Celebrate together, wherever you are." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Index,
});

const images = [tech, coffee, books, plants, wellness];
const categories = [
  { name: "All", occasion: "", icon: Grid2X2 },
  { name: "Team parties", occasion: "Team party", icon: Users },
  { name: "Birthdays", occasion: "Birthday", icon: Cake },
  { name: "Get-togethers", occasion: "Get-together", icon: PartyPopper },
];
const steps = [
  { icon: HandCoins, title: "Set your budget", description: "One total budget for your whole group. A little thought goes a long way." },
  { icon: Wallet, title: "Pay once", description: "Load your Mi Amego wallet. You're the host — your guests never pay." },
  { icon: Gift, title: "Pick and unwrap", description: "Every guest picks a number and unwraps a digital gift, wherever they are." },
];
const services = [
  { icon: CalendarDays, name: "Event management", description: "We plan it with you." },
  { icon: Utensils, name: "Catering", description: "Food and drinks for your group." },
  { icon: SprayCan, name: "Housekeeping", description: "Set-up and clean-up." },
];

function Index() {
  const [occasion, setOccasion] = useState("");
  const [date, setDate] = useState<Date>();
  const [guests, setGuests] = useState("");
  const [budget, setBudget] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dialog, setDialog] = useState<"login" | "plan" | null>(null);
  const [notified, setNotified] = useState<string[]>([]);
  const track = useRef<HTMLDivElement>(null);
  function submit() {
    const next = validatePlan({ occasion, date, guests, budget, currency });
    setErrors(next);
    if (Object.keys(next).length === 0) setDialog("plan");
  }
  function scroll(direction: number) {
    const el = track.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const target = direction > 0 && el.scrollLeft >= max - 2 ? 0 : direction < 0 && el.scrollLeft <= 2 ? max : el.scrollLeft + direction * (el.clientWidth / 2);
    el.scrollTo({ left: target, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  return (
    <>
      <header className="site-header page-container">
        <div className="brand"><img className="brand-mark" src={logo} alt="" /><span className="wordmark">MI AMEGO</span></div>
        <Button variant="subtle" className="login-button" onClick={() => setDialog("login")}>Log in <ChevronDown className="size-3" /></Button>
      </header>
      <main>
        <nav className="category-nav page-container" aria-label="Celebration categories">
          {categories.map(({ name, occasion: value, icon: Icon }) => <Button key={name} variant="category" data-active={occasion === value} aria-pressed={occasion === value} onClick={() => { setOccasion(value); setErrors({}); }}><Icon />{name}</Button>)}
        </nav>
        <section className="planner-band">
          <div className="page-container">
            <h1>Plan better, never regret!</h1>
            <form className="planner" onSubmit={(event) => { event.preventDefault(); submit(); }} noValidate>
              <div className="planner-field">
                <label className="field-label" htmlFor="occasion"><PartyPopper />Occasion</label>
                <Select value={occasion} onValueChange={setOccasion}><SelectTrigger id="occasion" className="planner-select" aria-invalid={Boolean(errors['occasion'])}><SelectValue placeholder="What’s the occasion?" /></SelectTrigger><SelectContent>{occasions.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="planner-field">
                <label className="field-label" htmlFor="when"><CalendarDays />When</label>
                <Popover open={calendarOpen} onOpenChange={setCalendarOpen}><PopoverTrigger asChild><Button id="when" variant="planner" aria-invalid={Boolean(errors['date'])}>{date ? format(date, "dd MMM yyyy") : "Pick a date"}</Button></PopoverTrigger><PopoverContent className="w-auto p-0 pointer-events-auto" align="center"><Calendar mode="single" selected={date} onSelect={value => { setDate(value); if (value) setCalendarOpen(false); }} disabled={value => !isFutureDate(value)} className="pointer-events-auto" /></PopoverContent></Popover>
              </div>
              <div className="planner-field">
                <label className="field-label" htmlFor="guests"><Users />Guests</label>
                <Input id="guests" className="planner-input" type="number" min="1" step="1" placeholder="How many?" value={guests} onChange={e => setGuests(e.target.value)} aria-invalid={Boolean(errors['guests'])} />
              </div>
              <div className="planner-field">
                <label className="field-label" htmlFor="budget"><Wallet />Budget</label>
                <div className="budget-row"><Input id="budget" className="planner-input" type="number" min="0.01" step="0.01" placeholder="Total amount" value={budget} onChange={e => setBudget(e.target.value)} aria-invalid={Boolean(errors['budget'])} /><Select value={currency} onValueChange={setCurrency}><SelectTrigger className="planner-select currency-select" aria-label="Currency"><SelectValue /></SelectTrigger><SelectContent>{currencies.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select></div>
              </div>
              <Button variant="round" type="submit" title="Plan your celebration" aria-label="Plan your celebration"><ArrowRight /></Button>
            </form>
            {Object.keys(errors).length > 0 && <p className="planner-errors" role="alert">{Object.values(errors).join(" ")}</p>}
            <p className="planner-caption"><Globe2 />For teams and friends, anywhere in the world.</p>
          </div>
        </section>
        <section className="gift-section page-container" aria-labelledby="gifts-heading">
          <div className="section-heading"><div><h2 id="gifts-heading">Gift ideas for every budget</h2><p>Delivered as digital gift cards, anywhere in the world.</p></div><div className="carousel-actions"><Button variant="subtle" size="icon" className="carousel-arrow" aria-label="Previous gift ideas" title="Previous gift ideas" onClick={() => scroll(-1)}><ArrowLeft /></Button><Button variant="subtle" size="icon" className="carousel-arrow" aria-label="Next gift ideas" title="Next gift ideas" onClick={() => scroll(1)}><ArrowRight /></Button></div></div>
          <div className="gift-track" ref={track}>{gifts.map((gift, index) => <article className="gift-card" key={gift.name}><img className="gift-image" src={images[index]?.url} alt={`${gift.name} gift illustration`} /><h3>{gift.name}</h3><p>from <strong>${gift.price}</strong></p></article>)}</div>
        </section>
        <section className="steps-section" aria-labelledby="steps-heading"><div className="page-container"><h2 id="steps-heading">How it works</h2><div className="steps-grid">{steps.map(({ icon: Icon, title, description }, index) => <article className="step" key={title}><span className="step-icon"><Icon /></span><div><h3><span className="step-number">0{index + 1}.</span> {title}</h3><p>{description}</p></div></article>)}</div></div></section>
        <section className="services-section page-container" aria-labelledby="services-heading"><div className="section-heading"><div className="services-heading"><h2 id="services-heading">More for your celebration</h2><span className="coming-soon"><Sparkles />Coming soon</span></div></div><div className="services-grid">{services.map(({ icon: Icon, name, description }) => <article className="service-card" key={name}><Icon className="service-icon" /><div><h3>{name}</h3><p>{description}</p>{notified.includes(name) ? <p className="notification" role="status"><Check />Thanks! We'll let you know.</p> : <Button variant="subtle" className="notify-button" aria-label={`Notify me about ${name.toLowerCase()}`} onClick={() => setNotified(current => [...current, name])}><Bell />Notify me</Button>}</div></article>)}</div></section>
      </main>
      <footer className="site-footer"><div className="brand"><img className="brand-mark" src={logo} alt="" /><span className="wordmark">MI AMEGO</span></div><span>·</span><span>Plan better, never regret!</span></footer>
      <Dialog open={dialog !== null} onOpenChange={open => { if (!open) setDialog(null); }}><DialogContent className="max-w-[calc(100%-32px)] sm:max-w-md"><DialogHeader><DialogTitle>{dialog === "login" ? "A little more joy is on its way." : "Your celebration, at a glance"}</DialogTitle><DialogDescription>{dialog === "login" ? "Mi Amego accounts are coming soon. For now, find a little inspiration for your next celebration." : "A thoughtful start to your next celebration. Invitations and gifting are coming soon."}</DialogDescription></DialogHeader>{dialog === "plan" && <dl className="summary-list"><div><dt>Occasion</dt><dd>{occasion}</dd></div><div><dt>When</dt><dd>{date ? format(date, 'dd MMM yyyy') : ''}</dd></div><div><dt>Guests</dt><dd>{guests} people</dd></div><div><dt>Total budget</dt><dd>{currency} {Number(budget).toLocaleString()}</dd></div></dl>}<Button variant="default" onClick={() => setDialog(null)}>{dialog === "login" ? "Back to the celebration" : "Keep exploring"}<ArrowRight /></Button></DialogContent></Dialog>
    </>
  );
}
