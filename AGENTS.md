<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application structure
- Keep the gift/Add-ons/confirmation wizard in the host event view so unsaved gift choices survive navigation between steps; coming-soon Add-ons have no financial inputs or spending calls.
- Reserve AI welcome generation atomically in owner-private daily/status-key rows before inference; only aggregate event state reaches the server-only AI gateway and failed or unknown generations are never replayed automatically.
- Use Lovable Cloud email accounts and owner-scoped events.
- Mystery event confirmation and anonymous gift claims run in transactional database functions; event and wallet locks plus unique event/email constraints prevent repeated spending and concurrent duplicate picks.
- Anonymous game reads expose only numbered availability and event names; gift names and guest PII stay owner-scoped, with only the freshly claimed gift returned to its guest.
- Keep demo conversion, gift allowance and generic gift validation in the browser-safe mystery module; database confirmation independently enforces the same rules.
- Keep event cost calculations in the browser-safe mystery module and independently enforce them atomically in confirmation; store service-fee debits separately from gift credits so refunds cannot include fees.
- Close events and return unused original-currency gift credits through locked database functions; closure and last-pick completion share one idempotent return function and never include fees.
- Guard event financial fields against direct authenticated writes and verify the original gift debit before returns; only event-date creation or changes require a future date so lifecycle updates work after the event.
- Reserve wallet funds and original-payment capacity in durable refund requests before Stripe calls; process allocations newest-first with item-level Stripe idempotency and verified atomic settlements, and never recreate uncertain refunds beyond Stripe's retention window.
- Fetch unwrap contact details only through the authenticated owner-scoped host event function and reuse one polling list on host event and share views to avoid public disclosure.
- Stripe wallet top-ups use the owner's test account; checkout creation requires account authentication, while only a signature-verified webhook may call the service-role-only atomic credit function, preventing forged or duplicate credits.
- Keep USD top-up amount rules in the shared browser-safe top-up module; keep Stripe SDK and private credentials behind dynamic server imports so secrets never enter the browser.
- Keep planner validation in a shared browser-safe module with rule tests so the date picker and submission enforce the same constraints.
- Define visual roles and reusable layout styles in src/styles.css and interactive variants in the shared Button component to keep the app consistent.
- Render SiteShell around the root Outlet so the linked brand, login state, and legal footer stay identical across routes; legal page framing and metadata use the shared legal-page module.
- Keep protected pages under _authenticated with the client-only account gate, and protect every private server function with requireSupabaseAuth and owner RLS; planner search fields persist through the public auth page.
- The root owns the single account-state subscriber and AccountContext; sign-out cancels and clears queries before clearing the session to avoid cross-account data reuse.
