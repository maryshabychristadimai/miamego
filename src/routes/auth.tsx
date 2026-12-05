import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { plannerSearch } from '@/lib/event-schema';

export const Route = createFileRoute('/auth')({
 validateSearch:plannerSearch,
 head:()=>({
  meta:[
   {title:'Mi Amego · Plan better, never regret!'},
   {name:'description',content:'Sign up or log in to plan your Mi Amego celebrations.'},
   {property:'og:title',content:'Mi Amego · Plan better, never regret!'},
   {property:'og:description',content:'Sign up or log in to plan your Mi Amego celebrations.'},
   {property:'og:type',content:'website'},
   {property:'og:url',content:'https://miamego.lovable.app/auth'},
   {name:'twitter:card',content:'summary_large_image'},
   {name:'twitter:title',content:'Mi Amego · Plan better, never regret!'},
  ],
  links:[{rel:'canonical',href:'https://miamego.lovable.app/auth'}],
 }),
 component:Auth,
});
function Auth() {
 const search=Route.useSearch(); const navigate=useNavigate();
 const [mode,setMode]=useState<'login'|'signup'>('login');
 const [email,setEmail]=useState(''); const [password,setPassword]=useState('');
 const [visible,setVisible]=useState(false); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
 async function submit(e:FormEvent) {
  e.preventDefault(); setBusy(true); setError('');
  try {
   const result=mode==='signup' ? await supabase.auth.signUp({email,password,options:{emailRedirectTo:window.location.origin}}) : await supabase.auth.signInWithPassword({email,password});
   if(result.error) { setError(result.error.message); return; }
   if(!result.data.session) { setError('Check your email to confirm your account.'); return; }
   if(search.next==='create') await navigate({to:'/create-event',search}); else await navigate({to:'/dashboard'});
  } catch { setError('We couldn’t connect. Please try again.'); } finally { setBusy(false); }
 }
 return <main className="account-page page-container"><h1>{mode==='signup'?'Create your account':'Welcome back'}</h1><p className="page-subtitle">{search.next==='create'?'Your celebration is ready to continue.':'Plan better, never regret!'}</p><div className="account-tabs"><Button variant={mode==='login'?'default':'ghost'} onClick={()=>{setMode('login');setError('');}}>Log in</Button><Button variant={mode==='signup'?'default':'ghost'} onClick={()=>{setMode('signup');setError('');}}>Sign up</Button></div><form className="account-form" onSubmit={submit}><label htmlFor="email">Email</label><Input id="email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/><label htmlFor="password">Password</label><div className="password-field"><Input id="password" type={visible?'text':'password'} autoComplete={mode==='signup'?'new-password':'current-password'} minLength={6} required value={password} onChange={e=>setPassword(e.target.value)}/><Button variant="ghost" size="icon" type="button" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff/>:<Eye/>}</Button></div>{error&&<p className="form-error" role="alert">{error}</p>}<Button type="submit" disabled={busy}>{busy?'Please wait…':mode==='signup'?'Create account':'Log in'}<ArrowRight/></Button></form></main>;
}
