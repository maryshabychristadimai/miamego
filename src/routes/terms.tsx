import { createFileRoute } from "@tanstack/react-router";
import { LegalContact, LegalPage, legalHead } from "@/components/legal-page";

export const Route = createFileRoute("/terms")({
  head: () => legalHead("Terms", "Draft demo terms for Mi Amego wallet credits, event spending, payments, and refunds.", "/terms"),
  component: Terms,
});

function Terms() {
  return <LegalPage title="Terms"><section><h2>Wallet credits and payments</h2><p>Hosts load credits into their Mi Amego wallet to fund their celebrations. Wallet top-ups are processed by Stripe in test mode; test payments do not charge a real card. Credits are added only after Stripe confirms a successful payment. The minimum top-up is USD 5. The dashboard displays your USD wallet balance and history. Gift spending and refunds are not connected in this version.</p></section><section><h2>Event spending</h2><p>Credits are spent per event, against the host’s total event budget. Guests never pay to participate or receive their gifts.</p></section><section><h2>Unused credits and refunds</h2><p>Unused event credits return to the host’s wallet and can be refunded to the original payment card on request. Test-mode refunds only reverse test transactions; no real money is moved.</p></section><LegalContact /></LegalPage>;
}
