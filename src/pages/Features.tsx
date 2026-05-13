import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import {
  ArrowRight, Sparkles, Upload, GitMerge, AlertTriangle, ListChecks,
  ShieldCheck, Users, Bot, ShieldAlert, Plug, FileBarChart2, LayoutDashboard,
  Brain, CheckCircle2, Zap, Eye, Lock, Network, Activity,
  Flame, GitCompare, GraduationCap, PlayCircle, FileDown,
  Settings2, FlaskConical, HeartPulse, LayoutGrid,
} from "lucide-react";
import { FeatureDetailDrawer } from "@/components/features/FeatureDetailDrawer";

import imgDashboard from "@/assets/features/dashboard.jpg";
import imgUpload from "@/assets/features/upload.jpg";
import imgRecons from "@/assets/features/reconciliations.jpg";
import imgEngine from "@/assets/features/engine.jpg";
import imgExceptions from "@/assets/features/exceptions.jpg";
import imgAudit from "@/assets/features/audit.jpg";
import imgTeam from "@/assets/features/team.jpg";
import imgSoon from "@/assets/features/coming-soon.jpg";

export type Status = "live" | "beta" | "soon";

export interface FeatureDetail {
  tagline: string;
  screenshots: { src: string; caption: string }[];
  workflow: { title: string; body: string }[];
  routes: { path: string; label: string }[];
}

export interface Feature {
  slug: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  status: Status;
  to?: string;
  highlights?: string[];
  detail: FeatureDetail;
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
        slug: "close-dashboard",
        icon: LayoutDashboard, title: "Close Dashboard", to: "/app", status: "live",
        desc: "Real-time close readiness, financial exposure, delayed entities, and SLA breaches in one executive view.",
        highlights: ["Live KPIs", "Entity risk heatmap", "CFO-ready"],
        detail: {
          tagline: "An executive cockpit for the close — readiness, exposure, and risk in real time.",
          screenshots: [{ src: imgDashboard, caption: "Close readiness, exposure, and entity risk on a single canvas." }],
          workflow: [
            { title: "Land on the dashboard", body: "Open /app to see close readiness, exposure, and SLA breaches at a glance." },
            { title: "Drill into entities", body: "Click any KPI or entity tile to inspect ownership, variance, and pending items." },
            { title: "Jump to action", body: "Hand off into Reconciliations, Exceptions, or the Match Engine without losing context." },
          ],
          routes: [
            { path: "/app", label: "Close dashboard" },
            { path: "/reconciliations", label: "Reconciliation queue" },
            { path: "/exceptions", label: "Exceptions inbox" },
          ],
        },
      },
      {
        slug: "board-pack",
        icon: FileDown, title: "Board Pack Export", to: "/app", status: "live",
        desc: "Generate a CFO-ready PDF in one click — KPIs, exception summary, risk heatmap, and AI-narrated highlights.",
        highlights: ["One-click PDF", "AI narrative", "Section toggles"],
        detail: {
          tagline: "Ship the board the same view the close team is looking at — narrated, branded, and audit-tagged.",
          screenshots: [{ src: imgDashboard, caption: "Export Board Pack from the Close Dashboard with section toggles." }],
          workflow: [
            { title: "Open the export dialog", body: "Click Export Board Pack on the dashboard to choose period and sections." },
            { title: "Toggle sections", body: "Include or exclude KPIs, exceptions, heatmap, what-changed narrative, and AI executive summary." },
            { title: "Generate PDF", body: "ReconIQ renders a branded, narrated pack and downloads it instantly." },
          ],
          routes: [
            { path: "/app", label: "Close dashboard" },
            { path: "/whats-changed", label: "Source delta narrative" },
            { path: "/risk-heatmap", label: "Source risk heatmap" },
          ],
        },
      },
      {
        slug: "unified-workspace",
        icon: LayoutGrid, title: "Unified Workspace", to: "/workspace", status: "live",
        desc: "Upload, matching, and exceptions in a single tabbed surface — with a live KPI bar and quick filters that follow you across tabs.",
        highlights: ["Tabbed flow", "Live KPI bar", "Quick filters"],
        detail: {
          tagline: "One screen for the entire close loop — upload, match, and resolve without context-switching.",
          screenshots: [{ src: imgDashboard, caption: "Workspace tabs unify Upload, Matching, and Exceptions with a shared KPI bar." }],
          workflow: [
            { title: "Open Workspace", body: "Land on /workspace — Matching is the default tab with live KPIs at the top." },
            { title: "Switch surfaces", body: "Hop between Upload, Matching, and Exceptions without losing filter state." },
            { title: "Act on the KPI", body: "Click the Exceptions KPI to jump straight into the prioritized inbox." },
          ],
          routes: [
            { path: "/workspace", label: "Open Workspace" },
            { path: "/workspace?tab=upload", label: "Upload tab" },
            { path: "/workspace?tab=exceptions", label: "Exceptions tab" },
          ],
        },
      },
    ],
  },
  {
    eyebrow: "Reconciliation",
    title: "From raw ledgers to a verified close",
    blurb: "An AI pipeline that ingests, matches, and resolves — with auditable reasoning behind every decision.",
    items: [
      {
        slug: "smart-upload",
        icon: Upload, title: "Smart Upload", to: "/upload", status: "live",
        desc: "Drop Excel, CSV, or ERP exports. AI auto-maps columns, normalizes references, and validates data quality.",
        highlights: ["Auto column mapping", "Schema validation", "Multi-source"],
        detail: {
          tagline: "Drop any source file — AI maps columns and prepares it for matching in seconds.",
          screenshots: [{ src: imgUpload, caption: "Drag-and-drop upload with AI column mapping and validation preview." }],
          workflow: [
            { title: "Drop your files", body: "Excel, CSV, or ERP exports — single or multi-source." },
            { title: "Confirm AI column map", body: "Review auto-mapped fields, accept or override low-confidence picks." },
            { title: "Validate data quality", body: "Schema, dedupe, and reference checks run automatically before ingestion." },
            { title: "Send to engine", body: "Push the prepared dataset into the AI Match Engine for reconciliation." },
          ],
          routes: [
            { path: "/upload", label: "Upload center" },
            { path: "/engine", label: "Run matching" },
          ],
        },
      },
      {
        slug: "reconciliations",
        icon: ListChecks, title: "Reconciliations", to: "/reconciliations", status: "live",
        desc: "Track every reconciliation cycle across entities — status, ownership, variance, and approvals in one queue.",
        highlights: ["Cycle tracking", "Owner workflow", "Approvals"],
        detail: {
          tagline: "One queue for every reconciliation — owners, variance, and approval state at a glance.",
          screenshots: [{ src: imgRecons, caption: "Reconciliation queue with status, ownership, and variance per cycle." }],
          workflow: [
            { title: "Pick a cycle", body: "Filter by entity, period, or status to find the reconciliations you own." },
            { title: "Review variance", body: "Inspect matched volume, residual variance, and exception count per item." },
            { title: "Approve or escalate", body: "Send clean reconciliations for approval; escalate exceptions to the inbox." },
          ],
          routes: [
            { path: "/reconciliations", label: "Reconciliation queue" },
            { path: "/exceptions", label: "Exceptions inbox" },
            { path: "/audit", label: "Audit trail" },
          ],
        },
      },
      {
        slug: "match-engine",
        icon: GitMerge, title: "AI Match Engine", to: "/engine", status: "live",
        desc: "Rules-first, AI-assisted matching — exact, fuzzy, and many-to-many. Every link comes with weighted signals and an auditable explanation.",
        highlights: ["Many-to-many", "Confidence scoring", "FX-aware"],
        detail: {
          tagline: "Exact, fuzzy, and many-to-many matching — every link confidence-scored and explainable.",
          screenshots: [{ src: imgEngine, caption: "Two-column match canvas with confidence scores and reasoning." }],
          workflow: [
            { title: "Pick sources", body: "Select the two ledgers or feeds you want to reconcile." },
            { title: "Configure the rule set", body: "Tune tolerances, FX handling, and match dimensions, or accept the AI default." },
            { title: "Run the engine", body: "Watch matches link in real time with confidence and reasoning per pair." },
            { title: "Review & approve", body: "Confirm high-confidence matches and route the rest to exceptions." },
          ],
          routes: [
            { path: "/upload", label: "Bring in source data" },
            { path: "/engine", label: "Match engine" },
            { path: "/exceptions", label: "Resolve unmatched" },
          ],
        },
      },
      {
        slug: "exceptions",
        icon: AlertTriangle, title: "Exceptions", to: "/exceptions", status: "live",
        desc: "AI prioritizes exceptions with root-cause analysis and suggested resolutions — resolve in minutes, not days.",
        highlights: ["Root-cause", "Suggested fixes", "Bulk resolve"],
        detail: {
          tagline: "An AI-prioritized inbox that explains why each exception happened and what to do next.",
          screenshots: [{ src: imgExceptions, caption: "Prioritized exceptions with root-cause AI panel and suggested fix." }],
          workflow: [
            { title: "Open the inbox", body: "Exceptions are auto-prioritized by financial impact and SLA risk." },
            { title: "Read root-cause", body: "AI explains the likely cause — timing, FX, missing reference, duplicate, etc." },
            { title: "Apply suggested fix", body: "Accept the suggested resolution, override, or request more info from the owner." },
            { title: "Bulk resolve", body: "Group similar exceptions and resolve them in one action." },
          ],
          routes: [
            { path: "/exceptions", label: "Exceptions inbox" },
            { path: "/engine", label: "Re-run match engine" },
            { path: "/audit", label: "Audit trail" },
          ],
        },
      },
      {
        slug: "playback-theater",
        icon: PlayCircle, title: "Playback Theater", to: "/reconciliations", status: "live",
        desc: "Scrub a reconciliation cycle on a timeline — see when matches landed, when exceptions opened, and how SLAs trended.",
        highlights: ["Timeline scrubber", "SLA replay", "Audit-grade"],
        detail: {
          tagline: "A cinematic timeline of how a reconciliation actually played out — frame by frame.",
          screenshots: [{ src: imgRecons, caption: "Playback Theater scrubs every match, override, and exception event." }],
          workflow: [
            { title: "Open from a recon row", body: "Click the Playback action on any reconciliation in the queue." },
            { title: "Scrub the timeline", body: "Step through matches, overrides, exceptions, and approvals as they happened." },
            { title: "Brief the audit team", body: "Use the playback as evidence — every event is logged and timestamped." },
          ],
          routes: [
            { path: "/reconciliations", label: "Reconciliation queue" },
            { path: "/audit", label: "Audit trail" },
          ],
        },
      },
    ],
  },
  {
    eyebrow: "Rules & Logic",
    title: "Deterministic rules, AI on top",
    blurb: "Author rules first, let AI assist — every decision versioned, simulated, and scored before it ships.",
    items: [
      {
        slug: "rule-engine",
        icon: Settings2, title: "Rule Engine", to: "/rules", status: "live",
        desc: "Author exact, fuzzy, and transformation match rules with priority order, versioning, and live telemetry per rule.",
        highlights: ["Versioned rules", "Priority order", "Telemetry"],
        detail: {
          tagline: "Rules are first-class — versioned, prioritized, and observable, so the engine never makes a decision you can't trace.",
          screenshots: [{ src: imgEngine, caption: "Rule Engine canvas with priority, version history, and per-rule telemetry." }],
          workflow: [
            { title: "Author a rule", body: "Pick a strategy — exact, fuzzy, or transformation — and define keys, tolerances, and weights." },
            { title: "Order by priority", body: "Drag rules into the order they should fire. Each run logs which rule won which match." },
            { title: "Watch telemetry", body: "Per-rule usage, accuracy, and override rate stream in as the engine runs." },
          ],
          routes: [
            { path: "/rules", label: "Rule Engine" },
            { path: "/engine", label: "Run matching" },
            { path: "/audit", label: "Audit trail" },
          ],
        },
      },
      {
        slug: "rule-simulation",
        icon: FlaskConical, title: "Rule Simulation", to: "/rules", status: "live",
        desc: "Dry-run a rule against historical data — preview matches generated, accuracy, and the impact on reconciliation before deploying.",
        highlights: ["Historical dry-run", "Accuracy preview", "Impact diff"],
        detail: {
          tagline: "Ship rules with confidence — simulate first, see what changes, then promote to production.",
          screenshots: [{ src: imgEngine, caption: "Simulation panel showing matches generated, accuracy, and reconciliation impact." }],
          workflow: [
            { title: "Pick a rule", body: "Select any draft or live rule from the Rule Engine list." },
            { title: "Run on history", body: "Simulate against your historical dataset — no production state is touched." },
            { title: "Read the impact", body: "See match count, accuracy, override risk, and the delta versus the current rule set." },
          ],
          routes: [
            { path: "/rules", label: "Rule Engine" },
            { path: "/engine", label: "Match engine" },
          ],
        },
      },
      {
        slug: "rule-health",
        icon: HeartPulse, title: "Rule Health", to: "/rules", status: "live",
        desc: "Per-rule health score blends success rate, override rate, confidence, and usage — flags inefficient or at-risk rules automatically.",
        highlights: ["Per-rule score", "At-risk detection", "Override flags"],
        detail: {
          tagline: "Know which rules are pulling their weight — and which ones need a rewrite — at a glance.",
          screenshots: [{ src: imgEngine, caption: "Rule Health panel with score bands: excellent, healthy, watch, at-risk." }],
          workflow: [
            { title: "Open Rule Health", body: "Each rule gets a 0–100 score from success rate, overrides, confidence, and usage." },
            { title: "Spot the bands", body: "Excellent · Healthy · Watch · At-risk · Unused — color-coded for triage." },
            { title: "Act on flags", body: "Low accuracy, high override, and inefficient flags surface candidates for revision or retirement." },
          ],
          routes: [
            { path: "/rules", label: "Rule Engine" },
            { path: "/ai-learning", label: "AI Learning" },
          ],
        },
      },
    ],
  },
  {
    eyebrow: "Governance",
    title: "Audit-ready by default",
    blurb: "Every action logged. Every decision explainable. Every role enforced.",
    items: [
      {
        slug: "audit-trail",
        icon: ShieldCheck, title: "Audit Trail", to: "/audit", status: "live",
        desc: "Immutable log of every match, override, approval, and upload — exportable for SOC 2 and statutory audits.",
        highlights: ["Immutable", "Exportable", "SOC 2-ready"],
        detail: {
          tagline: "An immutable, exportable record of every action — built for SOC 2 and statutory audits.",
          screenshots: [{ src: imgAudit, caption: "Immutable audit log with actor, action, timestamp, and hash." }],
          workflow: [
            { title: "Open the trail", body: "Every match, override, approval, and upload is logged automatically." },
            { title: "Filter by actor or entity", body: "Slice the log by user, action type, entity, or date range." },
            { title: "Export for auditors", body: "Hand auditors a signed export covering the period under review." },
          ],
          routes: [
            { path: "/audit", label: "Audit trail" },
            { path: "/team", label: "Team & roles" },
          ],
        },
      },
      {
        slug: "team",
        icon: Users, title: "Team & Roles", to: "/team", status: "live",
        desc: "Invite teammates, assign roles, and enforce least-privilege access across reconciliations and governance.",
        highlights: ["RBAC", "Invitations", "Org-scoped"],
        detail: {
          tagline: "Invite teammates and enforce least-privilege access across the workspace.",
          screenshots: [{ src: imgTeam, caption: "Team roster with role assignments and invitation flow." }],
          workflow: [
            { title: "Invite a teammate", body: "Send an email invite scoped to your organization." },
            { title: "Assign a role", body: "Pick from admin, approver, analyst, or viewer to enforce permissions." },
            { title: "Audit access", body: "Review who did what — every role change is logged in the audit trail." },
          ],
          routes: [
            { path: "/team", label: "Team & roles" },
            { path: "/audit", label: "Audit trail" },
          ],
        },
      },
    ],
  },
  {
    eyebrow: "Intelligence",
    title: "The intelligence layer for the close",
    blurb: "Conversational analysis, AI deltas, learning signals, and a live risk heatmap — already shipping inside ReconIQ.",
    items: [
      {
        slug: "ai-copilot",
        icon: Bot, title: "AI Copilot", to: "/copilot", status: "live",
        desc: "Ask plain-English questions about close health, variance drivers, exception backlogs, and root cause — grounded in your live data.",
        highlights: ["Streaming answers", "Voice input", "Cited sources"],
        detail: {
          tagline: "A conversational copilot grounded in your reconciliation, exception, and audit data.",
          screenshots: [{ src: imgDashboard, caption: "Streaming Copilot answers cite the rows, exceptions, and audit entries used." }],
          workflow: [
            { title: "Ask in plain English", body: "“Why did EU close slip 4 days?” Copilot streams an answer from live data." },
            { title: "See the reasoning", body: "Every answer cites the rows, exceptions, and audit entries it used." },
            { title: "Take action", body: "Trigger a re-run, escalate an exception, or draft a stakeholder note inline — or pop the dock anywhere." },
          ],
          routes: [
            { path: "/copilot", label: "Open Copilot" },
            { path: "/exceptions", label: "Exceptions inbox" },
          ],
        },
      },
      {
        slug: "risk-heatmap",
        icon: Flame, title: "Risk Heatmap", to: "/risk-heatmap", status: "live",
        desc: "Live entity × period heatmap of risk score, top causes, and exception count — click any cell to drill into the filtered exception list.",
        highlights: ["Entity / Cause / Priority", "Cell drill-down", "AI-scored"],
        detail: {
          tagline: "See where risk is concentrating, then drill into the exact exceptions driving it.",
          screenshots: [{ src: imgExceptions, caption: "Risk Heatmap with cell-level drill-down to a filtered exception list." }],
          workflow: [
            { title: "Pick a dimension", body: "Toggle between Entity, Root Cause, or Priority to slice the heatmap." },
            { title: "Hover for context", body: "Each cell shows risk score, top causes, and exception volume in a popover." },
            { title: "Drill into exceptions", body: "Click View N exceptions to land on a pre-filtered Exceptions inbox by entity, cause, and period." },
          ],
          routes: [
            { path: "/risk-heatmap", label: "Risk Heatmap" },
            { path: "/exceptions", label: "Exceptions inbox" },
          ],
        },
      },
      {
        slug: "whats-changed",
        icon: GitCompare, title: "What's Changed", to: "/whats-changed", status: "live",
        desc: "AI-narrated WoW / MoM / QoQ deltas across exceptions, exposure, match rate, and SLAs — with category bars and top drivers.",
        highlights: ["AI narrative", "Period toggle", "Top drivers"],
        detail: {
          tagline: "An automated delta brief for every period — what moved, why, and what to do next.",
          screenshots: [{ src: imgDashboard, caption: "Delta narrative across WoW, MoM, and QoQ with category bars." }],
          workflow: [
            { title: "Pick a period", body: "Toggle WoW, MoM, or QoQ to recompute the metric grid instantly." },
            { title: "Read the AI brief", body: "An AI narrative explains the headline movements and likely drivers." },
            { title: "Drill the drivers", body: "Click a category bar or driver to land on the exception or recon causing it." },
          ],
          routes: [
            { path: "/whats-changed", label: "What's Changed" },
            { path: "/risk-heatmap", label: "Risk Heatmap" },
          ],
        },
      },
      {
        slug: "ai-learning",
        icon: GraduationCap, title: "AI Learning", to: "/ai-learning", status: "live",
        desc: "Watch the engine improve in real time — accuracy trends, learning signals, category mix, and the human feedback shaping it.",
        highlights: ["Accuracy trend", "Learning signals", "Category filter"],
        detail: {
          tagline: "Transparency into how the model is learning from your team — what's improving, where, and why.",
          screenshots: [{ src: imgEngine, caption: "AI Learning timeline with accuracy chart and learning signals." }],
          workflow: [
            { title: "Open the timeline", body: "See every learning signal (override, confirm, rule edit) in chronological order." },
            { title: "Filter by category", body: "Slice by match-engine, exceptions, or root-cause to focus on one surface." },
            { title: "Track accuracy", body: "The accuracy chart shows how the model is trending after each batch of feedback." },
          ],
          routes: [
            { path: "/ai-learning", label: "AI Learning" },
            { path: "/audit", label: "Audit trail" },
          ],
        },
      },
      {
        slug: "risk-intelligence",
        icon: ShieldAlert, title: "Risk Intelligence", status: "soon",
        desc: "Continuous anomaly detection across vendors, entities, and accounts — surface risk before it surfaces in the boardroom.",
        highlights: ["Anomaly detection", "Vendor patterns", "Predictive"],
        detail: {
          tagline: "Continuous anomaly detection across vendors, entities, and accounts.",
          screenshots: [{ src: imgSoon, caption: "Preview — Risk Intelligence is on the roadmap." }],
          workflow: [
            { title: "Baseline the org", body: "Models learn normal patterns per vendor, entity, and account." },
            { title: "Flag deviations", body: "Spikes, duplicates, and unusual counterparties are surfaced early." },
            { title: "Investigate in context", body: "Jump from a signal straight to the underlying transactions and audit trail." },
          ],
          routes: [],
        },
      },
      {
        slug: "erp-integrations",
        icon: Plug, title: "ERP Integrations", status: "soon",
        desc: "Native connectors to NetSuite, SAP, Oracle, and Workday — with bi-directional sync and posting workflows.",
        highlights: ["NetSuite", "SAP", "Oracle"],
        detail: {
          tagline: "Native, bi-directional connectors to the systems your finance org already runs on.",
          screenshots: [{ src: imgSoon, caption: "Preview — ERP integrations are on the roadmap." }],
          workflow: [
            { title: "Connect your ERP", body: "OAuth or API-key flow for NetSuite, SAP, Oracle, or Workday." },
            { title: "Sync continuously", body: "Pull ledgers, vendors, and entities; push approved adjustments back." },
            { title: "Post with confidence", body: "Approved reconciliations and journal entries land back in your ERP." },
          ],
          routes: [],
        },
      },
    ],
  },
];

const PRINCIPLES = [
  { icon: Brain, title: "Explainable", body: "Every match ships with confidence, reasoning, and a model trail." },
  { icon: Eye, title: "Real-time", body: "Close readiness, exposure, and SLA breaches update the moment data lands." },
  { icon: Lock, title: "Audit-ready", body: "Immutable logs, RBAC, and SOC 2-aligned controls — out of the box." },
  { icon: Zap, title: "Fast to value", body: "Auto column mapping and AI matching ship results from day one." },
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

export default function Features() {
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const [activeSlug, setActiveSlug] = useState<string | null>(null);

  const allFeatures = useMemo(() => GROUPS.flatMap((g) => g.items), []);
  const active = useMemo(
    () => allFeatures.find((f) => f.slug === activeSlug) ?? null,
    [allFeatures, activeSlug],
  );

  // Sync from query param on mount / change
  useEffect(() => {
    const slug = params.get("feature");
    if (slug && allFeatures.some((f) => f.slug === slug)) {
      setActiveSlug(slug);
      setOpen(true);
    }
  }, [params, allFeatures]);

  const openFeature = (slug: string) => {
    setActiveSlug(slug);
    setOpen(true);
    const next = new URLSearchParams(params);
    next.set("feature", slug);
    setParams(next, { replace: true });
  };

  const handleOpenChange = (v: boolean) => {
    setOpen(v);
    if (!v) {
      const next = new URLSearchParams(params);
      next.delete("feature");
      setParams(next, { replace: true });
    }
  };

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
              {g.items.map((f, i) => (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-50px" }}
                  transition={{ duration: 0.35, delay: (i % 4) * 0.05 }}
                >
                  {(() => {
                    const isActive = open && activeSlug === f.slug;
                    return (
                  <button
                    type="button"
                    onClick={() => openFeature(f.slug)}
                    aria-pressed={isActive}
                    className={`group relative block w-full text-left h-full rounded-2xl border p-6 transition-all focus:outline-none focus:ring-2 focus:ring-accent-ai/40 ${
                      isActive
                        ? "border-accent-ai bg-surface-2 ring-2 ring-accent-ai/40 shadow-[0_0_0_1px_hsl(var(--accent-ai)/0.4),0_12px_40px_-12px_hsl(var(--accent-ai)/0.45)]"
                        : "border-border/70 bg-surface-1 hover:border-accent-ai/50"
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
                      <ArrowRight className="size-4 text-muted-foreground opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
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
                    <div className={`mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-accent-ai transition-opacity ${isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
                      {isActive ? "Showing details" : "View details"} <ArrowRight className="size-3.5" />
                    </div>
                  </button>
                    );
                  })()}
                </motion.div>
              ))}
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

      <FeatureDetailDrawer feature={active} open={open} onOpenChange={handleOpenChange} />
    </div>
  );
}
