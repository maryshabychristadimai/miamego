import { createFileRoute } from "@tanstack/react-router";
import { LegalContact, LegalPage, legalHead } from "@/components/legal-page";

export const Route = createFileRoute("/terms")({
  head: () => legalHead("Terms", "Draft demo terms for Mi Amego wallet credits, event spending, payments, and refunds.", "/terms"),
  component: Terms,
});

function Terms() {
  return <LegalPage title="Terms"><section><h2>Wallet credits and payments</h2><p>Hosts load credits into their Mi Amego wallet to fund their celebrations. Wallet top-ups are processed by Stripe in test mode; test payments do not charge a real card. Credits are added only after Stripe confirms a successful payment. The minimum top-up is USD 5. The dashboard displays your USD wallet balance and history. Confirming an event deducts the gift budget plus a 5% Mi Amego service fee from the USD wallet using fixed demo exchange rates. Gifts, the fee, and the total are shown before confirmation. Automatic gift-card purchasing, delivery, and refunds are not connected in this version.</p></section><section><h2>Event spending</h2><p>Credits are spent per event, against the host’s gift budget plus the service fee. The wallet must cover the total before an event can be confirmed. Guests never pay to participate or receive their gifts. One gift may be unwrapped per email per event. The host sends the revealed gift card to the guest’s email.</p></section><section><h2>Unused credits and refunds</h2><p>Only unused gift credits can return to the host’s wallet and be refunded to the original payment card on request. The Mi Amego service fee is never returned or refunded. Test-mode refunds only reverse test transactions; no real money is moved.</p></section><LegalContact /></LegalPage>;
}
