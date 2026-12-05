import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return <main className="legal-page page-container"><Link to="/" className="back-link">← Back to Mi Amego</Link><header className="legal-heading"><span className="draft-label">Draft – demo version</span><h1>{title}</h1><p>This draft covers host accounts and saved events, plus the planned gifting service. Payments are not connected in this version.</p></header><div className="legal-copy">{children}</div></main>;
}

export function LegalContact() {
  return <section><h2>Contact</h2><p>Questions, refund requests, or requests to delete your personal data: <a href="mailto:maryshaby@outlook.com">maryshaby@outlook.com</a>.</p></section>;
}

export function legalHead(title: string, description: string, path: string) {
  return {
    meta: [
      { title: `${title} · Mi Amego` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} · Mi Amego` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `https://miamego.lovable.app${path}` },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: `https://miamego.lovable.app${path}` }],
  };
}
