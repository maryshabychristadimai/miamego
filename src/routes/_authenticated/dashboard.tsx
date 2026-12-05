import { createFileRoute,Link } from '@tanstack/react-router';
import { queryOptions,useSuspenseQuery } from '@tanstack/react-query';
import { format,parseISO } from 'date-fns';
import { CalendarDays,Plus,Wallet } from 'lucide-react';
import { dashboardData } from '@/lib/events.functions';
import { legalHead } from '@/components/legal-page';
import { Button } from '@/components/ui/button';
import { paymentSearch } from '@/lib/top-up';
import { money } from '@/lib/mystery';
import { PaymentConfirmation } from '@/components/payment-confirmation';
import { WalletRefund } from '@/components/wallet-refund';
const dashboardOptions=(id:string)=>queryOptions({queryKey:['dashboard',id],queryFn:()=>dashboardData()});
export const Route=createFileRoute('/_authenticated/dashboard')({validateSearch:paymentSearch,head:()=>legalHead('Dashboard','Your Mi Amego events and wallet.','/dashboard'),loader:({context})=>context.queryClient.ensureQueryData(dashboardOptions(context.user.id)),component:Dashboard});
function Dashboard(){
 const {user}=Route.useRouteContext();const {data}=useSuspenseQuery({...dashboardOptions(user.id),refetchInterval:5000});const search=Route.useSearch();
 return <main className="dashboard-page page-container">
  <div className="dashboard-heading"><div><h1>Your celebrations</h1><p className="page-subtitle">Good times start with a little planning.</p></div><Button asChild><Link to="/create-event"><Plus/>Create event</Link></Button></div>
  {search.payment==='success'&&search.session_id&&<PaymentConfirmation sessionId={search.session_id} userId={user.id}/>}
  {search.payment==='cancelled'&&<p role="status" className="payment-status">Checkout cancelled. No credits were added.</p>}
  <section className="wallet-band"><div className="wallet-figures">
   <div><div className="wallet-label"><Wallet/>Available balance</div><p className="wallet-value">USD {data.available.toFixed(2)}</p></div>
   <div><div className="wallet-label">Reserved in open events</div><p className="wallet-reserved-value">USD {data.reserved.toFixed(2)}</p></div>
  </div><div className="wallet-actions"><Button variant="subtle" asChild><Link to="/top-up"><Plus/>Top up</Link></Button><WalletRefund userId={user.id} available={data.available} refundable={data.refundable} held={data.refund_hold} refund={data.refund}/></div></section>
  <section className="dashboard-section"><h2>Wallet history</h2>{data.history.length===0?<p className="empty-history">No wallet transactions yet.</p>:<ul className="history-list">{data.history.map(item=>{
   const amount=Number(item.amount);const returned=item.description.startsWith('Returned from ');const refunded=item.description==='Refunded to card';
   return <li key={item.id}><div>{item.description}{returned||refunded?`: ${money(Math.abs(amount),'USD')}`:''}<small>{format(parseISO(item.created_at),'dd MMM yyyy')}</small></div><span>{item.original_currency&&item.original_currency!=='USD'?<>{money(Number(item.original_amount),item.original_currency)} (≈ {amount<0?'−':''}{money(Math.abs(amount),'USD')})<small>Demo exchange rates</small></>:<>{amount>0?'+':'−'}{money(Math.abs(amount),'USD')}</>}</span></li>;
  })}</ul>}</section>
  <section className="dashboard-section"><h2>Your events</h2>{data.events.length===0?<div className="empty-events"><CalendarDays/><h3>Your next celebration starts here.</h3><Button asChild variant="subtle"><Link to="/create-event"><Plus/>Create event</Link></Button></div>:<div className="event-list">{data.events.map(event=><article key={event.id} className="event-item"><div className="event-item-icon"><CalendarDays/></div><div className="event-item-name"><h3>{event.name}</h3><p>{format(parseISO(event.event_date),'dd MMM yyyy')}{event.closed_at?' · Closed':''}</p></div><div className="event-item-guests">{event.guest_count} guests</div><div className="event-item-budget">{event.currency} {Number(event.total_budget).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</div><Button asChild variant="ghost" size="sm" className="event-item-link">{event.closed_at?<Link to="/choose-gifts/$eventId" params={{eventId:event.id}}>View event</Link>:event.status==='confirmed'?<Link to="/share/$eventId" params={{eventId:event.id}}>Share</Link>:<Link to="/choose-gifts/$eventId" params={{eventId:event.id}}>Choose gifts</Link>}</Button></article>)}</div>}</section>
 </main>;
}
