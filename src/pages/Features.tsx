import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import {
  ArrowRight, Sparkles, Upload, GitMerge, AlertTriangle, ListChecks,
  ShieldCheck, Users, Bot, ShieldAlert, Plug, FileBarChart2, LayoutDashboard,
  Brain, CheckCircle2, Clock, Zap, Eye, Lock, Network, Activity,
} from "lucide-react";

type Status = "live" | "beta" | "soon";

interface Feature {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  status: Status;
  to?: string;
  highlights?: string[];
}

interface Group {
  eyebrow: string;
  title: string;
  blurb: string;
  items: Feature[];
}

const GROUPS: Group[] = [
  {
    eyebrow: "Workspace",
    title: "Close intelligence, at a glance",
    blurb: "A unified workspace that surfaces close readiness, exposure, and SLA risk in real time.",
    items: [
      {
        icon: LayoutDashboard, title: "Close Dashboard", to: "/app", status: "live",
        desc: "Real-time close readiness, financial exposure, delayed entities, and SLA breaches in one executive view.",
        highlights: ["Live KPIs", "Entity risk heatmap", "CFO-ready"],
      },
    ],
  },
  {
    eyebrow: "Reconciliation",
    title: "From raw ledgers to a verified close",
    blurb: "An AI pipeline that ingests, matches, and resolves — with auditable reasoning behind every decision.",
    items: [
      {
        icon: Upload, title: "Smart Upload", to: "/upload", status: "live",
        desc: "Drop Excel, CSV, or ERP exports. AI auto-maps columns, normalizes references, and validates data quality.",
        highlights: ["Auto column mapping", "Schema validation", "Multi-source"],
      },
      {
        icon: ListChecks, title: "Reconciliations", to: "/reconciliations", status: "live",
        desc: "Track every reconciliation cycle across entities — status, ownership, variance, and approvals in one queue.",
        highlights: ["Cycle tracking", "Owner workflow", "Approvals"],
      },
      {
        icon: GitMerge, title: "AI Match Engine", to: "/engine", status: "live",
        desc: "Auto-match transactions with exact, fuzzy, and many-to-many intelligence. Confidence-scored, fully explainable.",
        highlights: ["Many-to-many", "Confidence scoring", "FX-aware"],
      },
      {
        icon: AlertTriangle, title: "Exceptions", to: "/exceptions", status: "live",
        desc: "AI prioritizes exceptions with root-cause analysis and suggested resolutions — resolve in minutes, not days.",
        highlights: ["Root-cause", "Suggested fixes", "Bulk resolve"],
      },
    ],
  },
  {
    eyebrow: "Governance",
    title: "Audit-ready by default",
    blurb: "Every action logged. Every decision explainable. Every role enforced.",
    items: [
      {
        icon: ShieldCheck, title: "Audit Trail", to: "/audit", status: "live",
        desc: "Immutable log of every match, override, approval, and upload — exportable for SOC 2 and statutory audits.",
        highlights: ["Immutable", "Exportable", "SOC 2-ready"],
      },
      {
        icon: Users, title: "Team & Roles", to: "/team", status: "live",
        desc: "Invite teammates, assign roles, and enforce least-privilege access across reconciliations and governance.",
        highlights: ["RBAC", "Invitations", "Org-scoped"],
      },
    ],
  },
  {
    eyebrow: "Intelligence",
    title: "The next layer of finance AI",
    blurb: "Conversational analysis, proactive risk signals, and ERP-native integrations — coming to ReconIQ.",
    items: [
      {
        icon: Bot, title: "AI Copilot", status: "soon",
        desc: "Ask questions in plain English about close health, variance drivers, and exception backlogs — grounded in your data.",
        highlights: ["Natural language", "Grounded answers", "Action-ready"],
      },
      {
        icon: ShieldAlert, title: "Risk Intelligence", status: "soon",
        desc: "Continuous anomaly detection across vendors, entities, and accounts — surface risk before it surfaces in the boardroom.",
        highlights: ["Anomaly detection", "Vendor patterns", "Predictive"],
      },
      {
        icon: Plug, title: "ERP Integrations", status: "soon",
        desc: "Native connectors to NetSuite, SAP, Oracle, and Workday — with bi-directional sync and posting workflows.",
        highlights: ["NetSuite", "SAP", "Oracle"],
      },
      {
        icon: FileBarChart2, title: "Reports", status: "soon",
        desc: "Board-ready packs, statutory schedules, and custom analytics — exported in seconds, not weeks.",
        highlights: ["Board packs", "Custom analytics", "Scheduled"],
      },
    ],
  },
];

const STATUS_STYLES: Record<Status, string> = {
  live: "bg-success/15 text-success border-success/30",
  beta: "bg-ai/15 text-ai border-ai/30",
  soon: "bg-muted text-muted-foreground border-border",
};

const STATUS_LABEL: Record<Status, string> = {
  live: "Live",
  beta: "Beta",
  soon: "Coming soon",
};

const PRINCIPLES = [
  { icon: Brain, title: "Explainable", body: "Every match ships with confidence, reasoning, and a model trail." },
  { icon: Eye, title: "Real-time", body: "Close readiness, exposure, and SLA breaches update the moment data lands." },
  { icon: Lock, title: "Audit-ready", body: "Immutable logs, RBAC, and SOC 2-aligned controls — out of the box." },
  { icon: Zap, title: "Fast to value", body: "Auto column mapping and AI matching ship results from day one." },
];

export default function Features() {
  return (
    <div className="px-6 lg:px-10 py-8 max-w-7xl mx-auto">
      <PageHeader
        eyebrow="Platform"
        title="Features"
        description="Everything ReconIQ does today — and what's shipping next. Built for finance teams who close with confidence."
        actions={
          <Button asChild className="gradient-ai text-white border-0 hover:opacity-90">
            <Link to="/app" className="gap-2">Open dashboard <ArrowRight className="size-4" /></Link>
          </Button>
        }
      />

      {/* Hero band */}
      <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-surface-1 p-8 md:p-10 mb-12">
        <div className="absolute inset-0 opacity-30 pointer-events-none"
          style={{ background: "radial-gradient(700px circle at 85% 0%, hsl(var(--accent-ai)/0.25), transparent 60%)" }} />
        <div className="relative max-w-3xl">
          <div className="text-xs uppercase tracking-[0.2em] text-accent-ai mb-3 inline-flex items-center gap-2">
            <Sparkles className="size-3.5" /> The ReconIQ platform
          </div>
          <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-tight leading-tight">
            One workspace for reconciliation, exceptions, and close intelligence.
          </h2>
          <p className="mt-4 text-muted-foreground leading-relaxed">
            Replace spreadsheets, side-channel approvals, and end-of-quarter fire drills with a continuous,
            AI-driven close pipeline — auditable end to end.
          </p>
          <div className="mt-7 grid grid-cols-2 md:grid-cols-4 gap-4">
            {PRINCIPLES.map((p) => (
              <div key={p.title} className="rounded-xl border border-border/70 bg-surface-2/60 p-4">
                <div className="size-8 rounded-lg bg-accent-ai/10 grid place-items-center text-accent-ai mb-3">
                  <p.icon className="size-4" />
                </div>
                <div className="font-display font-semibold text-sm">{p.title}</div>
                <div className="text-xs text-muted-foreground mt-1 leading-relaxed">{p.body}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Groups */}
      <div className="space-y-16">
        {GROUPS.map((g, gi) => (
          <section key={g.title}>
            <div className="max-w-3xl mb-8">
              <div className="text-xs uppercase tracking-[0.2em] text-accent-ai mb-2">{g.eyebrow}</div>
              <h2 className="font-display text-2xl md:text-3xl font-semibold tracking-tight">{g.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground max-w-2xl">{g.blurb}</p>
            </div>

            <div className="grid md:grid-cols-2 gap-5">
              {g.items.map((f, i) => {
                const Wrapper: any = f.to ? Link : "div";
                const wrapperProps = f.to ? { to: f.to } : {};
                return (
                  <motion.div
                    key={f.title}
                    initial={{ opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-50px" }}
                    transition={{ duration: 0.35, delay: (i % 4) * 0.05 }}
                  >
                    <Wrapper
                      {...wrapperProps}
                      className={`group relative block h-full rounded-2xl border border-border/70 bg-surface-1 p-6 transition-colors ${
                        f.to ? "hover:border-accent-ai/50" : "opacity-90"
                      }`}
                    >
                      <div className="flex items-start justify-between mb-5">
                        <div className="size-11 rounded-xl bg-accent-ai/10 grid place-items-center text-accent-ai">
                          <f.icon className="size-5" />
                        </div>
                        <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-md border ${STATUS_STYLES[f.status]}`}>
                          {STATUS_LABEL[f.status]}
                        </span>
                      </div>
                      <div className="font-display text-lg font-semibold mb-1.5 flex items-center gap-2">
                        {f.title}
                        {f.to && <ArrowRight className="size-4 text-muted-foreground opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />}
                      </div>
                      <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                      {f.highlights && (
                        <div className="mt-5 flex flex-wrap gap-1.5">
                          {f.highlights.map((h) => (
                            <span key={h} className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-surface-2/60 px-2.5 py-1 text-[11px] text-muted-foreground">
                              <CheckCircle2 className="size-3 text-accent-ai" /> {h}
                            </span>
                          ))}
                        </div>
                      )}
                    </Wrapper>
                  </motion.div>
                );
              })}
            </div>
            {gi < GROUPS.length - 1 && <div className="mt-16 h-px bg-border/60" />}
          </section>
        ))}
      </div>

      {/* CTA */}
      <div className="mt-20 relative overflow-hidden rounded-2xl border border-border/70 bg-surface-1 p-8 md:p-10">
        <div className="absolute -inset-10 gradient-ai opacity-10 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-xl">
            <div className="text-xs uppercase tracking-[0.2em] text-accent-ai mb-2 inline-flex items-center gap-2">
              <Network className="size-3.5" /> Built for the modern close
            </div>
            <h3 className="font-display text-2xl md:text-3xl font-semibold tracking-tight">
              Run your next close on ReconIQ.
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Start with a reconciliation, see the engine work, and ship a verified close — all in the same workspace.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild className="gradient-ai text-white border-0 hover:opacity-90">
              <Link to="/upload" className="gap-2"><Upload className="size-4" /> Upload data</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/engine" className="gap-2"><Activity className="size-4" /> Open match engine</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
