import { createFileRoute } from "@tanstack/react-router";
import { LegalContact, LegalPage, legalHead } from "@/components/legal-page";

export const Route = createFileRoute("/terms")({
  head: () => legalHead("Terms", "Draft demo terms for Mi Amego wallet credits, event spending, payments, and refunds.", "/terms"),
  component: Terms,
});

function Terms() {
  return <LegalPage title="Terms"><section><h2>Wallet credits and payments</h2><p>Hosts load credits into their Mi Amego wallet to fund their celebrations. Wallet top-ups and card refunds are processed by Stripe in test mode; no real money is moved. Credits are added only after Stripe confirms a successful payment. The minimum top-up is USD 5. Your wallet shows available balance and gift credits reserved in open events. Confirming an event deducts the gift budget plus a 5% Mi Amego service fee using fixed demo exchange rates. Gifts, the fee, and the total are shown before confirmation. Automatic gift-card purchasing and delivery are not connected.</p></section><section><h2>Event spending and closure</h2><p>The wallet must cover gifts plus the service fee before confirmation. Guests never pay, and one gift may be unwrapped per email per event. The host sends the gift card to the guest’s email. Hosts may close an event; events also close when every guest has picked. Unpicked gift credits return to the available balance once, and no further picks are allowed.</p></section><section><h2>Card refunds</h2><p>Hosts may refund all or part of their available card-funded balance to the original cards, against the most recent top-up payments first. Partial refunds are allowed, but total refunds never exceed each original payment. Reserved event credits cannot be refunded until returned. Credits awaiting refund confirmation are unavailable for spending. The Mi Amego service fee is never returned or refunded.</p></section><LegalContact /></LegalPage>;
}
