import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck, Lock, Users, Database, FileSearch, KeyRound,
  Server, Network, Mail, ScrollText, AlertTriangle, CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BookDemoModal } from "@/components/landing/BookDemoModal";
import { ThemeToggle } from "@/components/ThemeToggle";
import reconiqLogo from "@/assets/reconiq-logo-full.png";

const LAST_UPDATED = "June 25, 2026";
const SECURITY_EMAIL = "security@ficxit.com";
const OWNER = "FICXIT";

type Section = {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: React.ReactNode;
};

const sections: Section[] = [
  {
    id: "identity",
    icon: KeyRound,
    title: "Identity & access",
    body: (
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li>• Email/password and Google sign-in via our managed authentication provider.</li>
        <li>• Email verification is required before KYC submission.</li>
        <li>• Organization-scoped access with four roles: <span className="text-foreground">owner, admin, member, viewer</span>.</li>
        <li>• Super-admin privileges are isolated in a dedicated <code className="text-xs text-foreground">platform_roles</code> table — they cannot be granted by editing a user profile.</li>
        <li>• Sessions are managed server-side by the auth provider and rotated on sign-out.</li>
      </ul>
    ),
  },
  {
    id: "isolation",
    icon: Lock,
    title: "Multi-tenant data isolation",
    body: (
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li>• Row-Level Security (RLS) is enabled on every customer-facing table: organizations, members, transactions, reconciliations, matches, exceptions, audit events, KYC submissions, rules, uploads, and more.</li>
        <li>• All access is mediated by security-definer functions (<code className="text-xs text-foreground">is_org_member</code>, <code className="text-xs text-foreground">has_org_role_at_least</code>, <code className="text-xs text-foreground">current_org_id</code>, <code className="text-xs text-foreground">is_super_admin</code>) — not by client-side checks alone.</li>
        <li>• Organization scoping is enforced at the database layer; one tenant cannot read or mutate another tenant's rows.</li>
      </ul>
    ),
  },
  {
    id: "kyc",
    icon: ShieldCheck,
    title: "KYC & organization verification",
    body: (
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li>• KYC submission flow with explicit lifecycle: <span className="text-foreground">unsubmitted → pending → verified → rejected</span>.</li>
        <li>• Sensitive operations are gated by <code className="text-xs text-foreground">is_kyc_verified</code> at the database layer.</li>
        <li>• Submitted documents are scoped to the submitting organization and only visible to its admins and platform super-admins.</li>
      </ul>
    ),
  },
  {
    id: "audit",
    icon: FileSearch,
    title: "Audit trail",
    body: (
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li>• Every privileged action is recorded in <code className="text-xs text-foreground">audit_events</code> with actor, action, target, and structured details.</li>
        <li>• Organization-metadata changes are captured automatically by a database trigger with before/after diffs — no application code can bypass them.</li>
        <li>• Org admins see their organization's trail; the cross-tenant view is restricted to super-admins.</li>
      </ul>
    ),
  },
  {
    id: "infra",
    icon: Server,
    title: "Infrastructure & encryption",
    body: (
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li>• Hosted on Lovable Cloud (managed Postgres, auth, storage, and serverless functions).</li>
        <li>• TLS in transit for all browser, API, and edge-function traffic.</li>
        <li>• Encryption at rest is provided by the managed database platform.</li>
        <li>• Secrets (API keys, service credentials) live in the managed secret store. They are never committed to source control and never shipped in the browser bundle.</li>
        <li>• Privileged operations — invites, KYC submission, reconciliation runs, admin reporting — execute inside server-side Edge Functions, not in the client.</li>
      </ul>
    ),
  },
  {
    id: "subprocessors",
    icon: Network,
    title: "Subprocessors",
    body: (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs uppercase tracking-wider text-muted-foreground">
            <tr className="border-b border-border/60">
              <th className="py-2 pr-4 text-left font-medium">Provider</th>
              <th className="py-2 pr-4 text-left font-medium">Purpose</th>
              <th className="py-2 text-left font-medium">Data touched</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            <tr><td className="py-2 pr-4 text-foreground">Lovable Cloud</td><td className="py-2 pr-4 text-muted-foreground">Hosting, database, auth, storage, edge functions</td><td className="py-2 text-muted-foreground">All application data</td></tr>
            <tr><td className="py-2 pr-4 text-foreground">Google</td><td className="py-2 pr-4 text-muted-foreground">OAuth sign-in; Search Console (admin SEO reporting)</td><td className="py-2 text-muted-foreground">Account identity; site-level metrics only</td></tr>
            <tr><td className="py-2 pr-4 text-foreground">Lovable AI Gateway</td><td className="py-2 pr-4 text-muted-foreground">Copilot, match explanations, learning features</td><td className="py-2 text-muted-foreground">Prompts and contextual snippets sent at inference time</td></tr>
          </tbody>
        </table>
        <p className="mt-3 text-xs text-muted-foreground">This list reflects current integrations and will be updated here as the platform evolves.</p>
      </div>
    ),
  },
  {
    id: "handling",
    icon: Database,
    title: "Data handling & retention",
    body: (
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li>• Customer-uploaded transaction files are processed solely for reconciliation, matching, and the reports the organization requests.</li>
        <li>• We do not sell customer data and do not embed advertising trackers inside the authenticated app.</li>
        <li>• Data is retained for the life of the organization. On written request to {SECURITY_EMAIL}, we will delete an organization's data within 30 days, subject to legal retention requirements.</li>
        <li>• Backups are managed by the cloud platform and inherit the same access controls as the primary database.</li>
      </ul>
    ),
  },
  {
    id: "shared",
    icon: Users,
    title: "Shared responsibility",
    body: (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs uppercase tracking-wider text-muted-foreground">
            <tr className="border-b border-border/60">
              <th className="py-2 pr-4 text-left font-medium">Lovable Cloud provides</th>
              <th className="py-2 pr-4 text-left font-medium">{OWNER} operates</th>
              <th className="py-2 text-left font-medium">Customer is responsible for</th>
            </tr>
          </thead>
          <tbody>
            <tr className="align-top">
              <td className="py-2 pr-4 text-muted-foreground">Hosting, encryption at rest, managed Postgres &amp; auth, secret storage, platform patching.</td>
              <td className="py-2 pr-4 text-muted-foreground">RLS policies, role model, KYC workflow, audit trail, edge-function logic, application updates.</td>
              <td className="py-2 text-muted-foreground">Credential hygiene, accurate role assignment, KYC accuracy, prompt offboarding of departing users.</td>
            </tr>
          </tbody>
        </table>
      </div>
    ),
  },
  {
    id: "disclosure",
    icon: AlertTriangle,
    title: "Responsible disclosure",
    body: (
      <div className="space-y-2 text-sm text-muted-foreground">
        <p>If you believe you have found a security vulnerability in ReconIQ, please email <a className="text-foreground underline underline-offset-2 hover:text-primary" href={`mailto:${SECURITY_EMAIL}`}>{SECURITY_EMAIL}</a> with a description and reproduction steps.</p>
        <p>We commit to acknowledging legitimate reports within five business days and to working with researchers in good faith. Please do not publicly disclose issues until we've had a reasonable opportunity to investigate and remediate.</p>
      </div>
    ),
  },
  {
    id: "contact",
    icon: Mail,
    title: "Contact",
    body: (
      <div className="space-y-2 text-sm text-muted-foreground">
        <p>Security &amp; privacy questions: <a className="text-foreground underline underline-offset-2 hover:text-primary" href={`mailto:${SECURITY_EMAIL}`}>{SECURITY_EMAIL}</a></p>
        <p>For a Data Processing Agreement, deletion request, or due-diligence questionnaire, contact the same address and we'll route it to the right team.</p>
      </div>
    ),
  },
];

export default function Trust() {
  const [demoOpen, setDemoOpen] = useState(false);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = "Trust & Security — ReconIQ";

    const ensureMeta = (selector: string, create: () => HTMLElement) => {
      let el = document.head.querySelector(selector) as HTMLElement | null;
      if (!el) { el = create(); document.head.appendChild(el); }
      return el;
    };

    const desc = ensureMeta('meta[name="description"]', () => {
      const m = document.createElement("meta"); m.setAttribute("name", "description"); return m;
    });
    const prevDesc = desc.getAttribute("content");
    desc.setAttribute("content", "How ReconIQ protects your data: tenant isolation, RLS, role-based access, audit trail, encryption, and subprocessors.");

    const canonical = ensureMeta('link[rel="canonical"]', () => {
      const l = document.createElement("link"); l.setAttribute("rel", "canonical"); return l;
    });
    const prevCanonical = canonical.getAttribute("href");
    canonical.setAttribute("href", "/trust");

    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.text = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: "Trust & Security — ReconIQ",
      description: "ReconIQ data security overview maintained by FICXIT.",
      url: "/trust",
    });
    document.head.appendChild(ld);

    return () => {
      document.title = prevTitle;
      if (prevDesc !== null) desc.setAttribute("content", prevDesc);
      if (prevCanonical !== null) canonical.setAttribute("href", prevCanonical);
      document.head.removeChild(ld);
    };
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <BookDemoModal open={demoOpen} onOpenChange={setDemoOpen} />

      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl flex items-center justify-between px-6 py-3.5">
          <Link to="/" className="flex items-center">
            <img src={reconiqLogo} alt="ReconIQ" className="h-20 w-auto object-contain" />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm"><Link to="/">Home</Link></Button>
            <Button asChild size="sm" className="gradient-ai text-white border-0"><Link to="/auth">Sign in</Link></Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-16">
        {/* Hero */}
        <div className="mb-12">
          <p className="text-xs uppercase tracking-widest text-muted-foreground mb-3">Trust &amp; Security</p>
          <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">
            How <span className="text-gradient-ai">ReconIQ</span> protects your data
          </h1>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            This page is maintained by {OWNER} to answer common security and privacy questions about ReconIQ.
            It describes controls in place today and is not a third-party certification.
          </p>
          <div className="mt-6 flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface-1 px-3 py-1"><CheckCircle2 className="size-3.5 text-primary" /> RLS on every tenant table</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface-1 px-3 py-1"><CheckCircle2 className="size-3.5 text-primary" /> Role-based access</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface-1 px-3 py-1"><CheckCircle2 className="size-3.5 text-primary" /> TLS in transit, encryption at rest</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface-1 px-3 py-1"><CheckCircle2 className="size-3.5 text-primary" /> Full audit trail</span>
          </div>
        </div>

        {/* Quick nav */}
        <nav aria-label="On this page" className="mb-12 rounded-xl border border-border bg-surface-1 p-4">
          <p className="text-xs uppercase tracking-widest text-muted-foreground mb-3">On this page</p>
          <ul className="grid grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-2 text-sm">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-muted-foreground hover:text-foreground">{s.title}</a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Sections */}
        <div className="space-y-6">
          {sections.map(({ id, icon: Icon, title, body }) => (
            <section
              key={id}
              id={id}
              className="rounded-xl border border-border bg-card shadow-card p-6 scroll-mt-24"
            >
              <div className="flex items-start gap-3 mb-4">
                <div className="size-10 rounded-lg gradient-ai grid place-items-center text-white shrink-0">
                  <Icon className="size-5" />
                </div>
                <h2 className="font-display text-xl font-semibold tracking-tight pt-1.5">{title}</h2>
              </div>
              <div className="pl-[3.25rem]">{body}</div>
            </section>
          ))}
        </div>

        {/* Footer note */}
        <div className="mt-12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-xl border border-border/60 bg-surface-1 px-5 py-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <ScrollText className="size-4" />
            <span>Last updated {LAST_UPDATED}</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/" className="hover:text-foreground">Home</Link>
            <Link to="/features" className="hover:text-foreground">Features</Link>
            <button type="button" onClick={() => setDemoOpen(true)} className="hover:text-foreground">Book a demo</button>
          </div>
        </div>
      </main>

      <footer className="border-t border-border/60 py-10 mt-8">
        <div className="mx-auto max-w-7xl px-6 text-sm text-muted-foreground text-center">
          © {new Date().getFullYear()} ReconIQ — Financial Operations Intelligence
        </div>
      </footer>
    </div>
  );
}
