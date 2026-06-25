import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BookDemoModal } from "@/components/landing/BookDemoModal";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth, resolveOnboardingDest } from "@/app/AuthProvider";
import reconiqLogo from "@/assets/reconiq-logo-full.png";
import {
  ArrowRight, Sparkles, Upload, GitMerge, AlertTriangle, LineChart,
  ShieldCheck, Workflow, Brain, Layers, Lock, Database, CheckCircle2,
  Zap, Eye, Network, FileSpreadsheet, Activity, Bot, Flame, GitCompare,
  GraduationCap, FileDown, PlayCircle, Settings2, FlaskConical, HeartPulse,
} from "lucide-react";

const Stat = ({ k, v }: { k: string; v: string }) => (
  <div className="flex flex-col gap-1">
    <div className="text-3xl md:text-4xl font-display font-semibold tabular tracking-tight">{v}</div>
    <div className="text-xs uppercase tracking-widest text-muted-foreground">{k}</div>
  </div>
);

const Pill = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-surface-1 px-3 py-1 text-xs text-muted-foreground">
    {children}
  </span>
);

export default function Landing() {
  const [demoOpen, setDemoOpen] = useState(false);
  const openDemo = () => setDemoOpen(true);
  const { session, profile, org } = useAuth();
  const appDest = session ? resolveOnboardingDest(profile, org) : "/auth";
  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden">
      <BookDemoModal open={demoOpen} onOpenChange={setDemoOpen} />
      {/* NAV */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl flex items-center justify-between px-6 py-3.5">
          <Link to="/" className="flex items-center">
            <img src={reconiqLogo} alt="ReconIQ — Financial Operations Intelligence" width={320} height={80} fetchPriority="high" decoding="async" className="h-20 w-auto object-contain" />
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm text-muted-foreground">
            <a href="#problem" className="hover:text-foreground">Problem</a>
            <a href="#workflow" className="hover:text-foreground">Workflow</a>
            <a href="#explainable" className="hover:text-foreground">AI</a>
            <a href="#intelligence" className="hover:text-foreground">Intelligence</a>
            <a href="#dashboard" className="hover:text-foreground">Executive</a>
            <a href="#platform" className="hover:text-foreground">Platform</a>
            <a href="#enterprise" className="hover:text-foreground">Enterprise</a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {session ? (
              <Button asChild size="sm" className="gradient-ai text-white border-0"><Link to={appDest}>Go to app</Link></Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm"><Link to="/auth">Sign in</Link></Button>
                <Button size="sm" onClick={openDemo} className="gradient-ai text-white border-0">Book demo</Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative">
        <div className="absolute inset-0 bg-grid bg-grid-fade opacity-60" />
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 size-[820px] rounded-full blur-3xl opacity-30"
          style={{ background: "radial-gradient(closest-side, hsl(var(--accent-ai)/0.7), transparent 70%)" }} />
        <div className="relative mx-auto max-w-7xl px-6 pt-20 pb-24 md:pt-28 md:pb-32">
          <div className="flex justify-center mb-6">
            <Pill><span className="size-1.5 rounded-full bg-accent-ai pulse-ring" />Explainable AI · SOC-grade controls</Pill>
          </div>
          <h1 className="font-display text-center text-5xl md:text-7xl font-semibold tracking-tight leading-[1.02]">
            AI-Powered Financial Close
            <br />
            Intelligence <span className="text-gradient-ai">for modern finance teams</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-center text-base md:text-lg text-muted-foreground leading-relaxed">
            Automate transaction reconciliation, detect exceptions instantly, reduce month-end close
            delays, and give finance leaders complete operational visibility — with AI-powered matching
            and explainable intelligence.
          </p>
          <div className="mt-9 flex items-center justify-center gap-3">
            <Button size="lg" onClick={openDemo} className="gradient-ai text-white border-0 h-12 px-6 shadow-elev">
              Book demo <ArrowRight className="ml-1.5 size-4" />
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 px-6">
              <Link to="/auth">Explore interactive demo</Link>
            </Button>
          </div>

          {/* Hero visual */}
          <div className="relative mx-auto mt-16 max-w-6xl">
            <div className="rounded-2xl border border-border/70 bg-surface-1/80 backdrop-blur shadow-elev overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border/70 bg-surface-2/60">
                <span className="size-2.5 rounded-full bg-danger/70" />
                <span className="size-2.5 rounded-full bg-warning/70" />
                <span className="size-2.5 rounded-full bg-success/70" />
                <span className="ml-3 text-xs font-mono text-muted-foreground">reconiq.ai · live close</span>
                <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground"><Activity className="size-3.5 text-accent-ai" />Engine running</span>
              </div>
              <ReconciliationVisual />
            </div>
            <div className="absolute -inset-x-10 -bottom-10 h-40 bg-gradient-to-t from-background to-transparent pointer-events-none" />
          </div>

          {/* Trust strip */}
          <div className="mt-14 grid grid-cols-2 md:grid-cols-4 gap-8 max-w-4xl mx-auto">
            <Stat k="Automated match rate" v="92%" />
            <Stat k="Reduction in manual review" v="71%" />
            <Stat k="Hours saved per close" v="184+" />
            <Stat k="Explainable decisions" v="100%" />
          </div>
        </div>
      </section>

      {/* PROBLEM */}
      <section id="problem" className="relative py-24 border-t border-border/60">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-3xl">
            <div className="text-xs uppercase tracking-[0.2em] text-accent-ai mb-4">The real problem</div>
            <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight leading-tight">
              Finance teams don't have a reconciliation problem.<br />
              <span className="text-muted-foreground">They have a visibility problem.</span>
            </h2>
          </div>

          <div className="mt-14 grid md:grid-cols-2 gap-px bg-border/70 rounded-2xl overflow-hidden border border-border/70">
            <div className="bg-surface-1 p-8">
              <div className="text-xs uppercase tracking-widest text-muted-foreground mb-6">Traditional process</div>
              <ul className="space-y-4">
                {["Excel chaos","Manual matching","Delayed close cycles","Hidden financial risk","Scattered audit trails"].map((t) => (
                  <li key={t} className="flex items-center gap-3 text-foreground/80">
                    <span className="size-1.5 rounded-full bg-muted-foreground/60" />{t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-surface-2 p-8 relative overflow-hidden">
              <div className="absolute inset-0 opacity-30"
                style={{ background: "radial-gradient(600px circle at 80% 0%, hsl(var(--accent-ai)/0.25), transparent 60%)" }} />
              <div className="relative">
                <div className="text-xs uppercase tracking-widest text-accent-ai mb-6 inline-flex items-center gap-2">
                  <Sparkles className="size-3.5" /> ReconIQ
                </div>
                <ul className="space-y-4">
                  {["Unified AI workspace","AI-powered reconciliation","Real-time close intelligence","AI-driven anomaly detection","Centralized compliance visibility"].map((t) => (
                    <li key={t} className="flex items-center gap-3">
                      <CheckCircle2 className="size-4 text-accent-ai" />{t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* WORKFLOW */}
      <section id="workflow" className="py-24 border-t border-border/60 bg-surface-2/40">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-xs uppercase tracking-[0.2em] text-accent-ai mb-4">How it works</div>
          <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">From raw ledgers to a verified close.</h2>
          <p className="mt-4 text-muted-foreground max-w-2xl">A continuous pipeline — not a quarterly fire drill.</p>

          <div className="mt-14 grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { n:"01", icon: Upload, title:"Upload", body:"Drop Excel, CSV, or ERP exports. AI auto-maps columns and validates data quality." },
              { n:"02", icon: GitMerge, title:"Rules + AI Matching", body:"Deterministic rules fire first; AI assists with fuzzy and many-to-many matches — every link explainable." },
              { n:"03", icon: AlertTriangle, title:"Resolve Exceptions", body:"AI prioritizes exceptions with root-cause analysis and suggested resolutions." },
              { n:"04", icon: LineChart, title:"Close Faster", body:"Track reconciliation health, approvals, and close readiness in real time." },
            ].map((s) => (
              <div key={s.n} className="group relative rounded-2xl border border-border/70 bg-surface-1 p-6 hover:border-accent-ai/40 transition-colors">
                <div className="flex items-center justify-between mb-6">
                  <div className="size-10 rounded-lg bg-accent-ai/10 grid place-items-center text-accent-ai">
                    <s.icon className="size-5" />
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">{s.n}</span>
                </div>
                <div className="font-display text-xl font-semibold mb-2">{s.title}</div>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* EXPLAINABLE AI */}
      <section id="explainable" className="py-24 border-t border-border/60">
        <div className="mx-auto max-w-7xl px-6 grid lg:grid-cols-2 gap-14 items-center">
          <div>
            <div className="text-xs uppercase tracking-[0.2em] text-accent-ai mb-4 inline-flex items-center gap-2">
              <Brain className="size-3.5" /> Explainable AI
            </div>
            <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight leading-tight">
              Every match comes with reasoning your auditor will sign off on.
            </h2>
            <p className="mt-5 text-muted-foreground max-w-lg leading-relaxed">
              ReconIQ doesn't just match transactions — it explains why. Confidence scoring, normalized
              fields, variance analysis, and historical context, exposed for every decision.
            </p>
            <div className="mt-8 flex flex-wrap gap-2">
              {["Reference normalization","Variance tolerances","Vendor patterns","Date proximity","FX-aware","Many-to-many"].map(t =>
                <Pill key={t}>{t}</Pill>)}
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-6 rounded-3xl gradient-ai opacity-15 blur-2xl" />
            <div className="relative rounded-2xl border border-border/70 bg-surface-1 shadow-elev p-6">
              <div className="flex items-center justify-between">
                <div className="text-xs font-mono text-muted-foreground">match · TXN-48201 ↔ INV-9832</div>
                <span className="inline-flex items-center gap-1.5 text-xs font-mono px-2 py-1 rounded-md bg-success/15 text-success">
                  <CheckCircle2 className="size-3.5" /> Verified
                </span>
              </div>
              <div className="mt-5 flex items-end gap-4">
                <div className="text-6xl font-display font-semibold tabular text-gradient-ai">96%</div>
                <div className="pb-2 text-sm text-muted-foreground">Match confidence</div>
              </div>
              <div className="mt-2 h-2 rounded-full bg-surface-3 overflow-hidden">
                <div className="h-full gradient-ai" style={{ width: "96%" }} />
              </div>
              <div className="mt-6 space-y-3 text-sm">
                {[
                  "Reference normalized successfully",
                  "Amount variance within tolerance (0.4%)",
                  "Historical vendor pattern matched",
                  "Date proximity: 1 day",
                ].map(r => (
                  <div key={r} className="flex items-start gap-2.5">
                    <CheckCircle2 className="size-4 mt-0.5 text-accent-ai flex-shrink-0" />
                    <span className="text-foreground/85">{r}</span>
                  </div>
                ))}
              </div>
              <div className="mt-6 pt-5 border-t border-border/70 flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-mono">model · reconiq-match-v3</span>
                <span>Auditable · Logged</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* INTELLIGENCE LAYER — new upgrades */}
      <section id="intelligence" className="py-24 border-t border-border/60">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-3xl">
            <div className="text-xs uppercase tracking-[0.2em] text-accent-ai mb-4 inline-flex items-center gap-2">
              <Sparkles className="size-3.5" /> What's new
            </div>
            <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight leading-tight">
              The intelligence layer that closes the loop.
            </h2>
            <p className="mt-4 text-muted-foreground max-w-2xl">
              Five new AI surfaces — already shipping — turn ReconIQ from a reconciliation tool into a continuous close intelligence platform.
            </p>
          </div>

          <div className="mt-14 grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              { icon: Bot, tag: "Live", title: "AI Copilot", body: "Ask plain-English questions over close, exceptions, and audit data. Streaming answers, voice input, citations.", to: "/copilot" },
              { icon: Flame, tag: "Live", title: "Risk Heatmap", body: "Entity × period grid scored by AI. Click any cell to drill into a filtered exception list — by entity, cause, and period.", to: "/risk-heatmap" },
              { icon: GitCompare, tag: "Live", title: "What's Changed", body: "AI-narrated WoW / MoM / QoQ deltas across exposure, exceptions, match rate, and SLAs.", to: "/whats-changed" },
              { icon: GraduationCap, tag: "Live", title: "AI Learning", body: "Watch the engine improve with every override and confirm — accuracy chart, signals timeline, category mix.", to: "/ai-learning" },
              { icon: FileDown, tag: "Live", title: "Board Pack Export", body: "One-click branded PDF — KPIs, heatmap, what-changed, and an AI executive summary. CFO-ready.", to: "/app" },
              { icon: PlayCircle, tag: "Live", title: "Playback Theater", body: "Cinematic recon timeline — scrub matches, exceptions, and approvals exactly as they happened.", to: "/reconciliations" },
              { icon: Settings2, tag: "Live", title: "Rule Engine", body: "Author exact, fuzzy, and transformation rules with priority order, versioning, and per-rule telemetry.", to: "/rules" },
              { icon: FlaskConical, tag: "Live", title: "Rule Simulation", body: "Dry-run any rule on historical data — preview matches, accuracy, and reconciliation impact before deploying.", to: "/rules" },
              { icon: HeartPulse, tag: "Live", title: "Rule Health", body: "Per-rule scores from success rate, overrides, confidence, and usage — flags inefficient or at-risk rules automatically.", to: "/rules" },
            ].map((c) => (
              <Link
                key={c.title}
                to={c.to}
                className="group relative rounded-2xl border border-border/70 bg-surface-1 p-6 hover:border-accent-ai/50 transition-colors"
              >
                <div className="flex items-start justify-between mb-5">
                  <div className="size-10 rounded-lg bg-accent-ai/10 grid place-items-center text-accent-ai">
                    <c.icon className="size-5" />
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-md border bg-success/15 text-success border-success/30">
                    {c.tag}
                  </span>
                </div>
                <div className="font-display text-lg font-semibold mb-2 flex items-center gap-2">
                  {c.title}
                  <ArrowRight className="size-4 text-muted-foreground opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">{c.body}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* EXECUTIVE DASHBOARD */}
      <section id="dashboard" className="py-24 border-t border-border/60 bg-surface-2/40">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-3xl">
            <div className="text-xs uppercase tracking-[0.2em] text-accent-ai mb-4">For the corner office</div>
            <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">
              Give CFOs real-time close visibility.
            </h2>
            <p className="mt-4 text-muted-foreground max-w-2xl">
              Stop chasing spreadsheets the night before board prep. ReconIQ surfaces exposure, SLA breaches,
              and entity-level risk the moment they happen.
            </p>
          </div>

          <div className="mt-12 rounded-2xl border border-border/70 bg-surface-1 shadow-elev overflow-hidden">
            <div className="grid md:grid-cols-4 divide-x divide-border/70 border-b border-border/70">
              <KpiCell label="Close readiness" value="87%" trend="+6 pts" tone="success" />
              <KpiCell label="Financial exposure" value="$2.4M" trend="-18%" tone="success" />
              <KpiCell label="Delayed entities" value="3" trend="of 24" tone="warning" />
              <KpiCell label="SLA breaches" value="2" trend="this cycle" tone="danger" />
            </div>
            <div className="grid md:grid-cols-3 gap-px bg-border/70">
              <Card title="Risk heatmap" body={<Heatmap />} />
              <Card title="Unresolved exceptions" body={<ExceptionsList />} />
              <Card title="Close progress" body={<CloseProgress />} />
            </div>
          </div>
        </div>
      </section>

      {/* ENTERPRISE FEATURES */}
      <section id="enterprise" className="py-24 border-t border-border/60">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-xs uppercase tracking-[0.2em] text-accent-ai mb-4">Enterprise ready</div>
          <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">Built for the way real finance orgs operate.</h2>

          <div className="mt-14 grid md:grid-cols-3 gap-5">
            <FeatureGroup
              icon={Brain} title="AI Intelligence"
              items={["AI reconciliation engine","Explainable matching","Auto-learning patterns","Exception prioritization"]}
            />
            <FeatureGroup
              icon={Workflow} title="Financial Operations"
              items={["Multi-entity reconciliation","Approval workflows","Audit trails","Close monitoring"]}
            />
            <FeatureGroup
              icon={ShieldCheck} title="Enterprise Ready"
              items={["Role-based access","ERP-ready architecture","Compliance workflows","Scalable infrastructure"]}
            />
          </div>

          <div className="mt-12 grid md:grid-cols-4 gap-5">
            {[
              { icon: Lock, t: "SOC-aligned controls" },
              { icon: Database, t: "ERP & data warehouse ready" },
              { icon: Layers, t: "Multi-entity, multi-currency" },
              { icon: Eye, t: "End-to-end audit visibility" },
            ].map(c => (
              <div key={c.t} className="rounded-xl border border-border/70 bg-surface-1 p-5 flex items-center gap-3">
                <div className="size-9 rounded-lg bg-accent-ai/10 grid place-items-center text-accent-ai">
                  <c.icon className="size-4.5" />
                </div>
                <div className="text-sm font-medium">{c.t}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* COMPLETE PLATFORM */}
      <section id="platform" className="py-24 border-t border-border/60">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-3xl">
            <div className="text-xs uppercase tracking-[0.2em] text-accent-ai mb-4">The complete platform</div>
            <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">Every capability shipping today.</h2>
            <p className="mt-4 text-muted-foreground max-w-2xl">
              A full operational view of what's already live in ReconIQ — engine, governance, onboarding, and the roadmap.
            </p>
          </div>

          <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { icon: GitMerge, title: "Reconciliation Engine", items: ["Exact, fuzzy, many-to-many matching", "Confidence + feature weights", "FX-aware variance tolerances", "Run history & dataset summaries", "Reconciliations index with SLA"] },
              { icon: AlertTriangle, title: "Exceptions & Approvals", items: ["Priority + status + root cause", "AI suggested resolutions", "Heatmap drill-down filter", "Multi-level approval chain", "KYC-gated mutations"] },
              { icon: Bot, title: "AI Copilot (live)", items: ["Plain-English questions over close data", "Streaming answers with citations", "Voice input", "Global dock on every page", "Action-ready handoffs"] },
              { icon: Flame, title: "Risk Heatmap (live)", items: ["Entity × period × cause grid", "AI risk score per cell", "Top causes in popover", "One-click drill-down to exceptions", "Toggle Entity / Cause / Priority"] },
              { icon: GitCompare, title: "What's Changed (live)", items: ["WoW / MoM / QoQ deltas", "AI-narrated brief", "Category bars & top drivers", "Exposure & SLA trends", "Direct drill-through"] },
              { icon: GraduationCap, title: "AI Learning (live)", items: ["Learning signals timeline", "Accuracy trend chart", "Category & surface filters", "Override → improvement loop", "Audit-trailed feedback"] },
              { icon: FileDown, title: "Board Pack Export (live)", items: ["One-click branded PDF", "AI executive summary", "Toggle KPIs / heatmap / delta", "Period-scoped sections", "Audit-tagged"] },
              { icon: PlayCircle, title: "Playback Theater (live)", items: ["Cinematic recon timeline", "Scrub matches & exceptions", "SLA replay", "Audit-grade evidence", "From any recon row"] },
              { icon: ShieldCheck, title: "Multi-tenant & RBAC", items: ["Auto-provisioned organizations", "Role hierarchy: owner→viewer", "Email invites with 14-day tokens", "Row-level security on every table", "Per-org data isolation"] },
              { icon: Lock, title: "Onboarding & KYC", items: ["Email/password + Google OAuth", "6-digit email verification", "Org KYC submission flow", "Auto-skip for OAuth users", "Gated route guard"] },
              { icon: Eye, title: "Audit & Governance", items: ["Per-org event log", "Actor, action, target, details", "RLS-scoped read/insert", "Captures recon + KYC events", "Auditor role + view"] },
              { icon: Sparkles, title: "Roadmap", items: ["Risk Intelligence (anomaly scoring)", "ERP integrations (NetSuite, SAP, Oracle)", "Scheduled reports & exports", "Realtime collaboration cursors", "Adjustment posting back to ERP"] },
            ].map((g) => (
              <div key={g.title} className="rounded-2xl border border-border/70 bg-surface-1 p-6 hover:border-accent-ai/40 transition-colors">
                <div className="flex items-center gap-3 mb-5">
                  <div className="size-10 rounded-lg bg-accent-ai/10 grid place-items-center text-accent-ai">
                    <g.icon className="size-5" />
                  </div>
                  <div className="font-display text-base font-semibold">{g.title}</div>
                </div>
                <ul className="space-y-2.5 text-sm text-muted-foreground">
                  {g.items.map((i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="size-4 mt-0.5 text-accent-ai/80 flex-shrink-0" />
                      <span className="text-foreground/85">{i}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SOCIAL PROOF */}
      <section className="py-24 border-t border-border/60 bg-surface-2/40">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid lg:grid-cols-3 gap-10">
            <div>
              <div className="text-xs uppercase tracking-[0.2em] text-accent-ai mb-4">Built for</div>
              <h3 className="font-display text-3xl md:text-4xl font-semibold tracking-tight">Finance teams that close with confidence.</h3>
              <ul className="mt-6 space-y-3 text-muted-foreground">
                {["Controllers & assistant controllers","Shared services centers","Group finance & consolidation","Enterprise accounting operations"].map(t =>
                  <li key={t} className="flex items-center gap-2.5"><span className="size-1.5 rounded-full bg-accent-ai" />{t}</li>
                )}
              </ul>
            </div>
            <div className="lg:col-span-2 grid sm:grid-cols-3 gap-5">
              <BigStat v="92%" k="Automated match rate" />
              <BigStat v="71%" k="Reduction in manual review" />
              <BigStat v="184+" k="Hours saved per close cycle" />
            </div>
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section id="cta" className="py-28 border-t border-border/60 relative overflow-hidden">
        <div className="absolute inset-0 opacity-40"
          style={{ background: "radial-gradient(800px circle at 50% 0%, hsl(var(--accent-ai)/0.35), transparent 60%)" }} />
        <div className="relative mx-auto max-w-4xl px-6 text-center">
          <h2 className="font-display text-5xl md:text-6xl font-semibold tracking-tight leading-[1.05]">
            Stop reconciling manually.<br />
            <span className="text-gradient-ai">Start closing intelligently.</span>
          </h2>
          <p className="mt-6 text-muted-foreground max-w-xl mx-auto">
            See ReconIQ run against your own data in a 30-minute working session with our solutions team.
          </p>
          <div className="mt-9 flex items-center justify-center gap-3">
            <Button size="lg" onClick={openDemo} className="gradient-ai text-white border-0 h-12 px-7 shadow-elev">
              Book a demo <ArrowRight className="ml-1.5 size-4" />
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 px-7">
              <Link to="/auth">Explore the platform</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-border/60 py-10">
        <div className="mx-auto max-w-7xl px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-3">
            <img src={reconiqLogo} alt="ReconIQ" className="h-14 w-auto object-contain" />
            <span>© {new Date().getFullYear()} — Financial Operations Intelligence</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/features" className="hover:text-foreground">Features</Link>
            <Link to="/auth" className="hover:text-foreground">Sign in</Link>
            <button type="button" onClick={openDemo} className="hover:text-foreground">Book demo</button>
            <Link to="/trust" className="hover:text-foreground">Trust &amp; Security</Link>
            <Link to="/security" className="hover:text-foreground">Security Center</Link>
            <Link to="/sitemap" className="hover:text-foreground">Sitemap</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ---------- subcomponents ---------- */

function KpiCell({ label, value, trend, tone }: { label: string; value: string; trend: string; tone: "success"|"warning"|"danger" }) {
  const toneCls = { success: "text-success", warning: "text-warning", danger: "text-danger" }[tone];
  return (
    <div className="p-6">
      <div className="text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-2 flex items-end gap-2">
        <div className="font-display text-3xl font-semibold tabular">{value}</div>
        <div className={`text-xs font-mono ${toneCls} pb-1.5`}>{trend}</div>
      </div>
    </div>
  );
}

function Card({ title, body }: { title: string; body: React.ReactNode }) {
  return (
    <div className="bg-surface-1 p-6">
      <div className="text-xs uppercase tracking-widest text-muted-foreground mb-4">{title}</div>
      {body}
    </div>
  );
}

function Heatmap() {
  const cells = Array.from({ length: 36 });
  return (
    <div className="grid grid-cols-9 gap-1">
      {cells.map((_, i) => {
        const r = (Math.sin(i * 1.7) + 1) / 2;
        const bg = r > 0.75 ? "bg-danger/70" : r > 0.5 ? "bg-warning/70" : r > 0.25 ? "bg-accent-ai/40" : "bg-success/50";
        return <div key={i} className={`h-5 rounded-sm ${bg}`} />;
      })}
    </div>
  );
}

function ExceptionsList() {
  const rows = [
    { id: "EX-1042", t: "Amount mismatch", e: "Entity APAC-02", v: "$48,210" },
    { id: "EX-1039", t: "Missing reference", e: "Entity EU-07", v: "$12,400" },
    { id: "EX-1036", t: "Duplicate posting", e: "Entity NA-01", v: "$3,820" },
  ];
  return (
    <div className="space-y-2.5">
      {rows.map(r => (
        <div key={r.id} className="flex items-center justify-between text-sm border border-border/60 rounded-lg px-3 py-2">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="size-3.5 text-warning" />
            <span className="font-mono text-xs text-muted-foreground">{r.id}</span>
            <span>{r.t}</span>
          </div>
          <div className="text-xs text-muted-foreground tabular">{r.v}</div>
        </div>
      ))}
    </div>
  );
}

function CloseProgress() {
  const steps = [
    { l: "Bank reconciliations", p: 100 },
    { l: "AR / AP", p: 92 },
    { l: "Intercompany", p: 74 },
    { l: "Accruals & JE review", p: 41 },
  ];
  return (
    <div className="space-y-3">
      {steps.map(s => (
        <div key={s.l}>
          <div className="flex justify-between text-xs mb-1.5">
            <span>{s.l}</span><span className="font-mono text-muted-foreground">{s.p}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-3 overflow-hidden">
            <div className="h-full gradient-ai" style={{ width: `${s.p}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function FeatureGroup({ icon: Icon, title, items }: { icon: typeof Brain; title: string; items: string[] }) {
  return (
    <div className="rounded-2xl border border-border/70 bg-surface-1 p-7">
      <div className="size-10 rounded-lg gradient-ai grid place-items-center text-white shadow-elev mb-5">
        <Icon className="size-5" />
      </div>
      <div className="font-display text-xl font-semibold mb-4">{title}</div>
      <ul className="space-y-2.5">
        {items.map(i => (
          <li key={i} className="flex items-center gap-2.5 text-sm text-foreground/85">
            <CheckCircle2 className="size-4 text-accent-ai" />{i}
          </li>
        ))}
      </ul>
    </div>
  );
}

function BigStat({ v, k }: { v: string; k: string }) {
  return (
    <div className="rounded-2xl border border-border/70 bg-surface-1 p-7">
      <div className="font-display text-5xl font-semibold tabular text-gradient-ai">{v}</div>
      <div className="mt-2 text-sm text-muted-foreground">{k}</div>
    </div>
  );
}

/* Animated hero visual: ledgers connecting via AI */
function ReconciliationVisual() {
  const left = [
    { ref: "INV-9832", amt: "12,400.00", ok: true },
    { ref: "INV-9847", amt: "  3,820.00", ok: true },
    { ref: "INV-9851", amt: " 48,210.00", ok: false },
    { ref: "INV-9863", amt: "  7,200.00", ok: true },
    { ref: "INV-9870", amt: " 21,540.00", ok: true },
  ];
  const right = [
    { ref: "TXN-48201", amt: "12,400.00" },
    { ref: "TXN-48207", amt: " 3,820.00" },
    { ref: "TXN-48219", amt: "48,165.00" },
    { ref: "TXN-48224", amt: " 7,200.00" },
    { ref: "TXN-48231", amt: "21,540.00" },
  ];
  return (
    <div className="relative grid grid-cols-12 gap-0 p-5 md:p-7 bg-gradient-to-b from-surface-1 to-surface-2 min-h-[420px]">
      {/* Source A */}
      <Ledger title="Source A · ERP ledger" icon={FileSpreadsheet} rows={left.map(r => ({
        col1: r.ref, col2: r.amt, badge: r.ok ? "matched" : "exception"
      }))} className="col-span-12 md:col-span-4" />

      {/* Center engine */}
      <div className="col-span-12 md:col-span-4 relative grid place-items-center py-6">
        <div className="absolute inset-0 grid place-items-center pointer-events-none">
          <svg className="w-full h-full" viewBox="0 0 400 400" preserveAspectRatio="none">
            {[60, 130, 200, 270, 340].map((y, i) => (
              <g key={i}>
                <path d={`M0 ${y} C 120 ${y}, 280 ${[60,140,210,260,330][i]}, 400 ${[60,140,210,260,330][i]}`}
                  stroke="hsl(var(--accent-ai))" strokeWidth="1" fill="none" opacity={i === 2 ? 0.3 : 0.55}
                  strokeDasharray="4 6">
                  <animate attributeName="stroke-dashoffset" from="0" to="-200" dur={`${4 + i}s`} repeatCount="indefinite" />
                </path>
              </g>
            ))}
          </svg>
        </div>
        <div className="relative z-10 rounded-2xl border border-accent-ai/40 bg-surface-1 px-5 py-4 ring-ai">
          <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
            <Network className="size-3.5 text-accent-ai" /> reconiq-engine
          </div>
          <div className="mt-2 font-display text-2xl font-semibold tabular text-gradient-ai">96%</div>
          <div className="text-xs text-muted-foreground">avg confidence</div>
          <div className="mt-3 flex items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1 text-success"><CheckCircle2 className="size-3.5" />4 matched</span>
            <span className="inline-flex items-center gap-1 text-warning"><AlertTriangle className="size-3.5" />1 exception</span>
          </div>
          <div className="mt-3 h-1 rounded-full bg-surface-3 overflow-hidden">
            <div className="h-full gradient-ai ai-shimmer" style={{ width: "96%" }} />
          </div>
        </div>
      </div>

      {/* Source B */}
      <Ledger title="Source B · Bank statements" icon={Database} rows={right.map(r => ({
        col1: r.ref, col2: r.amt, badge: "linked"
      }))} className="col-span-12 md:col-span-4" />

      {/* Footer chip */}
      <div className="col-span-12 mt-5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-1 border border-border/70">
          <Zap className="size-3.5 text-accent-ai" /> Close readiness <span className="font-mono text-foreground">87%</span>
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-1 border border-border/70">
          Exposure <span className="font-mono text-foreground">$2.4M</span>
          <span className="text-success">↓ 18%</span>
        </span>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-1 border border-border/70">
          <Sparkles className="size-3.5 text-accent-ai" /> Many-to-many linking active
        </span>
      </div>
    </div>
  );
}

function Ledger({ title, icon: Icon, rows, className }: { title: string; icon: typeof Database; rows: { col1: string; col2: string; badge: string }[]; className?: string }) {
  const badgeCls = (b: string) =>
    b === "matched" ? "bg-success/15 text-success" :
    b === "exception" ? "bg-warning/15 text-warning" :
    "bg-accent-ai/15 text-accent-ai";
  return (
    <div className={`rounded-xl border border-border/70 bg-surface-1 overflow-hidden ${className ?? ""}`}>
      <div className="px-4 py-2.5 border-b border-border/70 flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="size-3.5" /> {title}
      </div>
      <div className="divide-y divide-border/60">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center justify-between px-4 py-2.5 text-xs font-mono">
            <span className="text-foreground/85">{r.col1}</span>
            <div className="flex items-center gap-2">
              <span className="tabular text-muted-foreground">{r.col2}</span>
              <span className={`px-1.5 py-0.5 rounded ${badgeCls(r.badge)}`}>{r.badge}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
