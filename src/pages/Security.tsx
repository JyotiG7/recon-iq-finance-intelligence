import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck, Lock, Download, FileBadge, KeyRound, Database, Server,
  FileSearch, Network, Mail, ScrollText, CheckCircle2, ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BookDemoModal } from "@/components/landing/BookDemoModal";
import { ThemeToggle } from "@/components/ThemeToggle";
import { DPARequestDialog } from "@/components/security/DPARequestDialog";
import reconiqLogo from "@/assets/reconiq-logo-full.png";

const LAST_UPDATED = "June 25, 2026";
const SECURITY_EMAIL = "security@ficxit.com";
const OWNER = "FICXIT";
const PDF_HREF = "/security-overview.pdf";
const DPA_HREF = "/dpa.pdf";
const DPA_REQUEST_SUBJECT = "Request: Countersigned DPA for ReconIQ";
const DPA_REQUEST_BODY = `Hi ReconIQ Security Team,

We'd like to request a countersigned copy of the ReconIQ Data Processing Agreement.

Company / legal entity: 
Primary contact name: 
Contact email: 
Billing / workspace identifier (if known): 
Jurisdiction(s) of processing: 
Preferred signature method (DocuSign / PDF / other): 
Any redlines or annex changes to discuss: 

Please send the executed PDF back to this email address.

Thanks,`;
const DPA_MAILTO = `mailto:${SECURITY_EMAIL}?subject=${encodeURIComponent(DPA_REQUEST_SUBJECT)}&body=${encodeURIComponent(DPA_REQUEST_BODY)}`;

type Posture = {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  status: string;
  tone: "ready" | "aligned" | "active";
  body: string;
};

const posture: Posture[] = [
  {
    icon: FileBadge,
    label: "SOC 2",
    status: "In readiness",
    tone: "ready",
    body: "Gap assessment against the SOC 2 Trust Services Criteria is underway. No SOC 2 report has been issued and we do not claim attestation today.",
  },
  {
    icon: FileBadge,
    label: "ISO/IEC 27001",
    status: "Controls-aligned",
    tone: "aligned",
    body: "Aligned with ISO/IEC 27001:2022 Annex A control families across access, cryptography, operations, supplier and incident management. Not certified.",
  },
  {
    icon: Lock,
    label: "Encryption in transit",
    status: "TLS 1.2+",
    tone: "active",
    body: "All browser, API and edge-function traffic is served over TLS 1.2 or higher. HTTP is redirected to HTTPS.",
  },
  {
    icon: Database,
    label: "Encryption at rest",
    status: "AES-256",
    tone: "active",
    body: "Database, storage and backups are encrypted at rest with AES-256 by the managed cloud platform.",
  },
];

const toneClass: Record<Posture["tone"], string> = {
  ready: "bg-amber-500/10 text-amber-600 border-amber-500/30 dark:text-amber-300",
  aligned: "bg-primary/10 text-primary border-primary/30",
  active: "bg-emerald-500/10 text-emerald-600 border-emerald-500/30 dark:text-emerald-300",
};

type Section = {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: React.ReactNode;
};

const sections: Section[] = [
  {
    id: "soc2",
    icon: FileBadge,
    title: "SOC 2 readiness",
    body: (
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li>• ReconIQ is in the readiness phase for SOC 2 Type I — no audit report has been issued.</li>
        <li>• Policies covering access control, change management, incident response and vendor management are being documented against the Trust Services Criteria.</li>
        <li>• Audit firm, scope and expected report window will be published here once contracted.</li>
        <li>• Customers requiring evidence today can request the latest readiness summary under NDA.</li>
      </ul>
    ),
  },
  {
    id: "iso",
    icon: FileBadge,
    title: "ISO/IEC 27001 alignment",
    body: (
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li>• Our controls map to ISO/IEC 27001:2022 Annex A — access control, cryptography, operations security, supplier relationships and incident management.</li>
        <li>• We do not currently hold an ISO/IEC 27001 certificate; this page will be updated if a certification pathway is started.</li>
      </ul>
    ),
  },
  {
    id: "encryption",
    icon: Lock,
    title: "Encryption",
    body: (
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li>• <span className="text-foreground">In transit:</span> TLS 1.2 or higher for every browser, API and edge-function request.</li>
        <li>• <span className="text-foreground">At rest:</span> AES-256 disk encryption provided by the managed cloud database and storage platform.</li>
        <li>• <span className="text-foreground">Secrets:</span> API keys and service credentials live in the managed secret store — never in source control, never in the browser bundle.</li>
        <li>• <span className="text-foreground">Backups:</span> Inherit the same encryption and access controls as the primary database.</li>
      </ul>
    ),
  },
  {
    id: "identity",
    icon: KeyRound,
    title: "Identity & access",
    body: (
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li>• Email/password and Google OAuth sign-in via the managed authentication provider.</li>
        <li>• Email verification required before KYC submission.</li>
        <li>• Four organisation roles: <span className="text-foreground">owner, admin, member, viewer</span>.</li>
        <li>• Super-admin privileges live in a dedicated <code className="text-xs text-foreground">platform_roles</code> table — they cannot be granted by editing a user profile.</li>
      </ul>
    ),
  },
  {
    id: "isolation",
    icon: ShieldCheck,
    title: "Multi-tenant isolation",
    body: (
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li>• Row-Level Security (RLS) is enabled on every customer-facing table.</li>
        <li>• All access is mediated by security-definer functions (<code className="text-xs text-foreground">is_org_member</code>, <code className="text-xs text-foreground">has_org_role_at_least</code>, <code className="text-xs text-foreground">current_org_id</code>, <code className="text-xs text-foreground">is_super_admin</code>).</li>
        <li>• Tenants cannot read or mutate other tenants' rows — isolation is enforced at the database layer.</li>
      </ul>
    ),
  },
  {
    id: "audit",
    icon: FileSearch,
    title: "Audit trail",
    body: (
      <ul className="space-y-2 text-sm text-muted-foreground">
        <li>• Privileged actions are recorded in <code className="text-xs text-foreground">audit_events</code> with actor, action, target and structured details.</li>
        <li>• Organization-metadata changes are captured automatically by a database trigger with before/after diffs.</li>
        <li>• Org admins see their organisation's trail; the cross-tenant view is restricted to super-admins.</li>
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
            <tr><td className="py-2 pr-4 text-foreground">Google</td><td className="py-2 pr-4 text-muted-foreground">OAuth sign-in; Search Console (SEO reporting)</td><td className="py-2 text-muted-foreground">Account identity; site-level metrics</td></tr>
            <tr><td className="py-2 pr-4 text-foreground">Lovable AI Gateway</td><td className="py-2 pr-4 text-muted-foreground">Copilot, match explanations, learning features</td><td className="py-2 text-muted-foreground">Prompts and contextual snippets at inference time</td></tr>
          </tbody>
        </table>
      </div>
    ),
  },
  {
    id: "incident",
    icon: Mail,
    title: "Incident & vulnerability response",
    body: (
      <div className="space-y-2 text-sm text-muted-foreground">
        <p>Report suspected vulnerabilities to <a href={`mailto:${SECURITY_EMAIL}`} className="text-foreground underline underline-offset-2 hover:text-primary">{SECURITY_EMAIL}</a>. Legitimate reports are acknowledged within five business days.</p>
        <p>Customer-impacting security incidents are communicated to affected organisation admins without undue delay.</p>
      </div>
    ),
  },
];

export default function Security() {
  const [demoOpen, setDemoOpen] = useState(false);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = "Security & Compliance — ReconIQ";

    const ensureMeta = (selector: string, create: () => HTMLElement) => {
      let el = document.head.querySelector(selector) as HTMLElement | null;
      if (!el) { el = create(); document.head.appendChild(el); }
      return el;
    };
    const desc = ensureMeta('meta[name="description"]', () => {
      const m = document.createElement("meta"); m.setAttribute("name", "description"); return m;
    });
    const prevDesc = desc.getAttribute("content");
    desc.setAttribute("content", "ReconIQ security posture: SOC 2 readiness, ISO 27001 alignment, TLS 1.2+ in transit, AES-256 at rest, RLS isolation, full audit trail. Download the security overview.");

    const canonical = ensureMeta('link[rel="canonical"]', () => {
      const l = document.createElement("link"); l.setAttribute("rel", "canonical"); return l;
    });
    const prevCanonical = canonical.getAttribute("href");
    canonical.setAttribute("href", "/security");

    return () => {
      document.title = prevTitle;
      if (prevDesc !== null) desc.setAttribute("content", prevDesc);
      if (prevCanonical !== null) canonical.setAttribute("href", prevCanonical);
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
            <Button asChild variant="ghost" size="sm"><Link to="/trust">Trust</Link></Button>
            <Button asChild size="sm" className="gradient-ai text-white border-0"><Link to="/auth">Sign in</Link></Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16">
        {/* Hero */}
        <div className="grid lg:grid-cols-[1.4fr_1fr] gap-10 items-start mb-14">
          <div>
            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-3">Security &amp; Compliance Center</p>
            <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">
              Built on <span className="text-gradient-ai">defensible</span> controls
            </h1>
            <p className="mt-4 max-w-2xl text-muted-foreground">
              This center is maintained by {OWNER} and summarises the security and privacy controls operating
              in ReconIQ today. It is app-owner documentation, not an independent certification.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={PDF_HREF}
                download="ReconIQ-Security-Overview.pdf"
                className="inline-flex items-center gap-2 rounded-lg gradient-ai text-white px-5 py-2.5 text-sm font-medium shadow-elevated hover:opacity-95 transition"
              >
                <Download className="size-4" />
                Download Security Overview (PDF)
              </a>
              <a
                href={DPA_HREF}
                download="ReconIQ-DPA-Template.pdf"
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface-1 px-5 py-2.5 text-sm font-medium text-foreground hover:bg-surface-2 transition"
              >
                <FileBadge className="size-4" />
                Download DPA template (PDF)
              </a>
              <DPARequestDialog
                trigger={
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface-1 px-5 py-2.5 text-sm font-medium text-foreground hover:bg-surface-2 transition"
                  >
                    <Mail className="size-4" />
                    Request countersigned DPA
                  </button>
                }
              />
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              <ScrollText className="inline size-3.5 mr-1 align-[-2px]" />
              Last updated {LAST_UPDATED}
            </p>
          </div>

          {/* Posture summary card */}
          <aside className="rounded-2xl border border-border bg-card shadow-card p-5">
            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-4">Current posture</p>
            <ul className="space-y-3">
              {posture.map(({ icon: Icon, label, status, tone, body }) => (
                <li key={label} className="flex items-start gap-3">
                  <div className="size-9 rounded-lg bg-surface-1 border border-border grid place-items-center shrink-0">
                    <Icon className="size-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-foreground">{label}</span>
                      <span className={`text-[10px] uppercase tracking-wider rounded-full border px-2 py-0.5 ${toneClass[tone]}`}>
                        {status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </aside>
        </div>

        {/* Quick anchors */}
        <nav aria-label="On this page" className="mb-12 rounded-xl border border-border bg-surface-1 p-4">
          <p className="text-xs uppercase tracking-widest text-muted-foreground mb-3">On this page</p>
          <ul className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-2 text-sm">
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

        {/* CTA strip */}
        <div className="mt-12 rounded-2xl border border-border bg-gradient-to-br from-surface-1 to-card p-6 md:p-8 grid md:grid-cols-2 gap-5">
          <div className="flex items-start gap-4">
            <div className="size-12 rounded-xl gradient-ai grid place-items-center text-white shrink-0">
              <Download className="size-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-display text-lg font-semibold tracking-tight">Security overview</p>
              <p className="text-sm text-muted-foreground mt-1 mb-3">Printable PDF of everything on this page.</p>
              <a
                href={PDF_HREF}
                download="ReconIQ-Security-Overview.pdf"
                className="inline-flex items-center gap-2 rounded-lg gradient-ai text-white px-4 py-2 text-sm font-medium shadow-elevated hover:opacity-95 transition"
              >
                <Download className="size-4" />
                Download PDF
              </a>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="size-12 rounded-xl bg-surface-2 border border-border grid place-items-center text-primary shrink-0">
              <FileBadge className="size-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-display text-lg font-semibold tracking-tight">DPA template</p>
              <p className="text-sm text-muted-foreground mt-1 mb-3">GDPR-aligned template with TOMs and sub-processor annex. Template only — not an executed agreement.</p>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={DPA_HREF}
                  download="ReconIQ-DPA-Template.pdf"
                  className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-2 transition"
                >
                  <Download className="size-4" />
                  Download DPA
                </a>
                <DPARequestDialog
                  trigger={
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 rounded-lg gradient-ai text-white px-4 py-2 text-sm font-medium shadow-elevated hover:opacity-95 transition"
                    >
                      <Mail className="size-4" />
                      Request countersigned copy
                    </button>
                  }
                />
                <Link
                  to="/trust"
                  className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                >
                  View Trust page <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Footer note */}
        <p className="mt-10 text-xs text-muted-foreground flex items-center gap-2">
          <CheckCircle2 className="size-3.5 text-primary" />
          Page maintained by {OWNER}. For DPA, deletion or due-diligence requests, contact{" "}
          <a className="text-foreground underline underline-offset-2 hover:text-primary" href={`mailto:${SECURITY_EMAIL}`}>{SECURITY_EMAIL}</a>.
        </p>
      </main>

      <footer className="border-t border-border/60 py-10 mt-8">
        <div className="mx-auto max-w-7xl px-6 text-sm text-muted-foreground text-center">
          © {new Date().getFullYear()} ReconIQ — Financial Operations Intelligence
        </div>
      </footer>
    </div>
  );
}
