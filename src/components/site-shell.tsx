import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import logo from "@/assets/mi-amego-logo.svg";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

function Brand() {
  return <Link to="/" className="brand" aria-label="Mi Amego home"><img className="brand-mark" src={logo} alt="" /><span className="wordmark">MI AMEGO</span></Link>;
}

export function SiteShell({ children }: { children: ReactNode }) {
  const [loginOpen, setLoginOpen] = useState(false);
  return <div className="site-shell">
    <header className="site-header page-container"><Brand /><Button variant="subtle" className="login-button" onClick={() => setLoginOpen(true)}>Log in <ChevronDown className="size-3" /></Button></header>
    <div className="site-content">{children}</div>
    <footer className="site-footer"><div className="footer-brand-row"><Brand /><span>·</span><span>Plan better, never regret!</span></div><div className="footer-legal-row"><span>© 2026 Mi Amego. All rights reserved.</span><nav aria-label="Legal"><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link></nav></div></footer>
    <Dialog open={loginOpen} onOpenChange={setLoginOpen}><DialogContent className="max-w-[calc(100%-32px)] sm:max-w-md"><DialogHeader><DialogTitle>A little more joy is on its way.</DialogTitle><DialogDescription>Mi Amego accounts are coming soon. For now, find a little inspiration for your next celebration.</DialogDescription></DialogHeader><Button onClick={() => setLoginOpen(false)}>Back to the celebration<ArrowRight /></Button></DialogContent></Dialog>
  </div>;
}
