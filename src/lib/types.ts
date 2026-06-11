export type Role = "cfo" | "controller" | "manager" | "analyst" | "auditor";

export type EntityCode = "ACME-IN" | "ACME-US" | "ACME-EMEA" | "ACME-APAC" | "ACME-LATAM" | "ACME-HOLD";

export interface Entity {
  code: EntityCode;
  name: string;
  region: string;
  currency: string;
  flag: string;
  owner: string;
}

export type ReconType = "AR" | "AP" | "Bank" | "Intercompany";
export type ReconStatus = "not_started" | "in_progress" | "review" | "blocked" | "complete";

export interface ReconciliationSummary {
  id: string;
  name: string;
  entity: EntityCode | string;
  type: ReconType;
  period: string;
  status: ReconStatus;
  owner: string;
  exceptions: number;
  matched: number;
  total: number;
  value: number;
  currency: string;
  lastRun: string;
  /** ISO timestamp of last successful run; used to render a fresh relative label. */
  lastRunAt?: string;
  /** ISO timestamp when the recon was created; used for live SLA computation. */
  createdAt?: string;
  slaHours: number;
  hoursToSla: number;
}

export interface Transaction {
  id: string;
  reference: string;
  normalizedRef: string;
  date: string;
  amount: number;
  party: string;
  description: string;
  source: "A" | "B";
  currency?: string;
}

export type MatchType = "exact" | "fuzzy" | "many_to_one" | "one_to_many" | "many_to_many" | "suggested";

export interface MatchRow {
  id: string;
  type: MatchType;
  confidence: number;
  aSide: Transaction[];
  bSide: Transaction[];
  variance: number;
  reasoning: string[];
  features: { label: string; weight: number; value: string }[];
  status: "auto" | "accepted" | "rejected" | "review";
  /** When a user-defined Rule Engine rule produced this match. */
  ruleId?: string;
  ruleName?: string;
}

export type ExceptionPriority = "critical" | "high" | "medium" | "low";
export type ExceptionStatus = "open" | "investigating" | "pending_approval" | "resolved" | "disputed" | "carried_forward";
export type RootCause = "timing" | "missing_entry" | "fx_revaluation" | "duplicate" | "reference_mismatch" | "amount_variance";

export interface ExceptionItem {
  id: string;
  title: string;
  entity: EntityCode | string;
  reconId: string;
  reconName: string;
  rootCause: RootCause;
  priority: ExceptionPriority;
  status: ExceptionStatus;
  impact: number;
  currency: string;
  ageDays: number;
  owner: string;
  assignee: string;
  aiConfidence: number;
  suggestion: string;
  suggestionDetail: string;
  transactions: Transaction[];
  comments: { id: string; author: string; role: Role; at: string; text: string }[];
  approvalChain: { level: number; role: string; user: string; status: "pending" | "approved" | "rejected" | "waiting"; at?: string }[];
  attachments: { name: string; size: string; type: string }[];
  createdAt: string;
  /** Set when this exception was rolled into a new period from a closed recon. */
  carriedFrom?: { reconId: string; period: string };
}

export type AuditActor = { name: string; role: Role | "system" | "ai" };
export interface AuditEvent {
  id: string;
  at: string;
  actor: AuditActor;
  action: string;
  entity?: EntityCode;
  target: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  category: "match" | "exception" | "approval" | "upload" | "config" | "auth";
}
