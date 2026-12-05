import { createFileRoute,Link } from '@tanstack/react-router';
import { queryOptions,useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { format,parseISO } from 'date-fns';
import { CalendarDays,Plus,Wallet } from 'lucide-react';
import { dashboardData } from '@/lib/events.functions';
import { legalHead } from '@/components/legal-page';
import { Button } from '@/components/ui/button';
const dashboardOptions=(id:string)=>queryOptions({queryKey:['dashboard',id],queryFn:()=>dashboardData()});
export const Route=createFileRoute('/_authenticated/dashboard')({head:()=>legalHead('Dashboard','Your Mi Amego events and wallet.','/dashboard'),loader:({context})=>context.queryClient.ensureQueryData(dashboardOptions(context.user.id)),component:Dashboard});
function Dashboard(){
 const {user}=Route.useRouteContext();const {data}=useSuspenseQuery(dashboardOptions(user.id));const [topUp,setTopUp]=useState(false);
 return <main className="dashboard-page page-container"><div className="dashboard-heading"><div><h1>Your celebrations</h1><p className="page-subtitle">Good times start with a little planning.</p></div><Button asChild><Link to="/create-event"><Plus/>Create event</Link></Button></div><section className="wallet-band"><div><div className="wallet-label"><Wallet/>Wallet balance</div><p className="wallet-value">USD {data.balance.toFixed(2)}</p></div><div><Button variant="subtle" onClick={()=>setTopUp(true)}><Plus/>Top up</Button>{topUp&&<p role="status" className="wallet-note">Top-ups are coming soon.</p>}</div></section><section className="dashboard-section"><h2>Wallet history</h2>{data.history.length===0?<p className="empty-history">No wallet transactions yet.</p>:<ul className="history-list">{data.history.map(item=><li key={item.id}><div>{item.description}<small>{format(parseISO(item.created_at),'dd MMM yyyy')}</small></div><span>USD {Number(item.amount).toFixed(2)}</span></li>)}</ul>}</section><section className="dashboard-section"><h2>Your events</h2>{data.events.length===0?<div className="empty-events"><CalendarDays/><h3>Your next celebration starts here.</h3><Button asChild variant="subtle"><Link to="/create-event"><Plus/>Create event</Link></Button></div>:<div className="event-list">{data.events.map(event=><article key={event.id} className="event-item"><div className="event-item-icon"><CalendarDays/></div><div className="event-item-name"><h3>{event.name}</h3><p>{format(parseISO(event.event_date),'dd MMM yyyy')}</p></div><div className="event-item-guests">{event.guest_count} guests</div><div className="event-item-budget">{event.currency} {Number(event.total_budget).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</div></article>)}</div>}</section></main>;
}
