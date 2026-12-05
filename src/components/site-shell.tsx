import { Link, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, LayoutDashboard, LogOut } from "lucide-react";
import logo from "@/assets/mi-amego-logo.svg";
import { Button } from "@/components/ui/button";
import { DropdownMenu,DropdownMenuContent,DropdownMenuTrigger,DropdownMenuItem,DropdownMenuSeparator,DropdownMenuLabel } from '@/components/ui/dropdown-menu';
import { useAccount } from '@/hooks/use-account';
import { supabase } from '@/integrations/supabase/client';

function Brand() {
  return <Link to="/" className="brand" aria-label="Mi Amego home"><img className="brand-mark" src={logo} alt="" /><span className="wordmark">MI AMEGO</span></Link>;
}
export function SiteShell({ children }: { children: ReactNode }) {
 const {user,loading}=useAccount(); const client=useQueryClient(); const navigate=useNavigate();
 async function logout(){ await client.cancelQueries();client.clear();await supabase.auth.signOut();await navigate({to:'/auth',replace:true}); }
 const initials=(user?.email??'').split('@')[0]?.slice(0,2).toUpperCase()??'ME';
 return <div className="site-shell">
  <header className="site-header page-container"><Brand />{user?<DropdownMenu><DropdownMenuTrigger asChild><Button variant="round" className="account-avatar" aria-label="Account menu">{initials}</Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-64"><DropdownMenuLabel className="break-all font-normal">{user.email}</DropdownMenuLabel><DropdownMenuSeparator/><DropdownMenuItem asChild><Link to="/dashboard"><LayoutDashboard/>Dashboard</Link></DropdownMenuItem><DropdownMenuItem onSelect={()=>{void logout();}}><LogOut/>Log out</DropdownMenuItem></DropdownMenuContent></DropdownMenu>:<Button asChild variant="subtle" className="login-button" disabled={loading}><Link to="/auth">Log in<ChevronDown className="size-3"/></Link></Button>}</header>
  <div className="site-content">{children}</div>
  <footer className="site-footer"><div className="footer-brand-row"><Brand /><span>·</span><span>Plan better, never regret!</span></div><div className="footer-legal-row"><span>© 2026 Mi Amego. All rights reserved.</span><nav aria-label="Legal"><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link></nav></div></footer>
 </div>;
}
