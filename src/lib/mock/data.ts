import type { Entity, ReconciliationSummary, ExceptionItem, AuditEvent, MatchRow, Transaction } from "../types";
import { currentMonthPeriod } from "../stores/orgMetadata";

export const entities: Entity[] = [
  { code: "ACME-HOLD", name: "Acme Holdings Ltd", region: "Global", currency: "USD", flag: "🌐", owner: "P. Mehta" },
  { code: "ACME-US", name: "Acme US Inc.", region: "North America", currency: "USD", flag: "🇺🇸", owner: "S. Reynolds" },
  { code: "ACME-IN", name: "Acme India Pvt Ltd", region: "APAC", currency: "INR", flag: "🇮🇳", owner: "A. Kulkarni" },
  { code: "ACME-EMEA", name: "Acme EMEA B.V.", region: "EMEA", currency: "EUR", flag: "🇪🇺", owner: "L. Janssen" },
  { code: "ACME-APAC", name: "Acme APAC Pte.", region: "APAC", currency: "SGD", flag: "🇸🇬", owner: "W. Tan" },
  { code: "ACME-LATAM", name: "Acme LatAm S.A.", region: "LATAM", currency: "BRL", flag: "🇧🇷", owner: "R. Silva" },
];

/** Current period label ("Mon YYYY"), evaluated at module load so demos always reflect today. */
export const currentPeriod = currentMonthPeriod();
/** Close deadline = 5th of next month, computed from today. */
export const closeDeadline = (() => {
  const d = new Date();
  const next = new Date(d.getFullYear(), d.getMonth() + 1, 5);
  return next.toISOString().slice(0, 10);
})();

export const reconciliations: ReconciliationSummary[] = [
  { id: "REC-2611-001", name: "AR – Top 50 customers", entity: "ACME-US", type: "AR", period: currentPeriod, status: "in_progress", owner: "S. Reynolds", exceptions: 12, matched: 1842, total: 1980, value: 14_280_400, currency: "USD", lastRun: "2h ago", slaHours: 48, hoursToSla: 22 },
  { id: "REC-2611-002", name: "AP – Vendor master", entity: "ACME-US", type: "AP", period: currentPeriod, status: "review", owner: "J. Park", exceptions: 4, matched: 980, total: 992, value: 6_412_900, currency: "USD", lastRun: "12m ago", slaHours: 36, hoursToSla: 9 },
  { id: "REC-2611-003", name: "Bank – Citi Operating", entity: "ACME-US", type: "Bank", period: currentPeriod, status: "complete", owner: "J. Park", exceptions: 0, matched: 412, total: 412, value: 22_984_120, currency: "USD", lastRun: "1d ago", slaHours: 24, hoursToSla: -2 },
  { id: "REC-2611-004", name: "IC – US ↔ India", entity: "ACME-IN", type: "Intercompany", period: currentPeriod, status: "blocked", owner: "A. Kulkarni", exceptions: 7, matched: 142, total: 168, value: 2_410_220, currency: "USD", lastRun: "5h ago", slaHours: 24, hoursToSla: -4 },
  { id: "REC-2611-005", name: "AR – Distributors", entity: "ACME-IN", type: "AR", period: currentPeriod, status: "in_progress", owner: "A. Kulkarni", exceptions: 9, matched: 612, total: 680, value: 84_220_000, currency: "INR", lastRun: "3h ago", slaHours: 48, hoursToSla: 14 },
  { id: "REC-2611-006", name: "Bank – HDFC Payroll", entity: "ACME-IN", type: "Bank", period: currentPeriod, status: "complete", owner: "A. Kulkarni", exceptions: 0, matched: 188, total: 188, value: 12_840_000, currency: "INR", lastRun: "1d ago", slaHours: 24, hoursToSla: 3 },
  { id: "REC-2611-007", name: "AP – EU suppliers", entity: "ACME-EMEA", type: "AP", period: currentPeriod, status: "in_progress", owner: "L. Janssen", exceptions: 5, matched: 422, total: 460, value: 3_120_400, currency: "EUR", lastRun: "1h ago", slaHours: 36, hoursToSla: 18 },
  { id: "REC-2611-008", name: "IC – EMEA ↔ Holdings", entity: "ACME-EMEA", type: "Intercompany", period: currentPeriod, status: "review", owner: "L. Janssen", exceptions: 2, matched: 96, total: 102, value: 4_812_000, currency: "EUR", lastRun: "30m ago", slaHours: 24, hoursToSla: 6 },
  { id: "REC-2611-009", name: "Bank – DBS Operating", entity: "ACME-APAC", type: "Bank", period: currentPeriod, status: "in_progress", owner: "W. Tan", exceptions: 3, matched: 268, total: 282, value: 6_120_000, currency: "SGD", lastRun: "4h ago", slaHours: 24, hoursToSla: 7 },
  { id: "REC-2611-010", name: "AR – APAC distributors", entity: "ACME-APAC", type: "AR", period: currentPeriod, status: "blocked", owner: "W. Tan", exceptions: 11, matched: 320, total: 380, value: 9_400_000, currency: "SGD", lastRun: "8h ago", slaHours: 48, hoursToSla: -6 },
  { id: "REC-2611-011", name: "AP – LATAM vendors", entity: "ACME-LATAM", type: "AP", period: currentPeriod, status: "not_started", owner: "R. Silva", exceptions: 0, matched: 0, total: 312, value: 14_800_000, currency: "BRL", lastRun: "—", slaHours: 36, hoursToSla: 30 },
  { id: "REC-2611-012", name: "IC – LATAM ↔ Holdings", entity: "ACME-LATAM", type: "Intercompany", period: currentPeriod, status: "in_progress", owner: "R. Silva", exceptions: 4, matched: 64, total: 78, value: 2_100_000, currency: "BRL", lastRun: "2h ago", slaHours: 24, hoursToSla: 11 },
  { id: "REC-2611-013", name: "Consol – Holdings rollup", entity: "ACME-HOLD", type: "Intercompany", period: currentPeriod, status: "review", owner: "P. Mehta", exceptions: 1, matched: 48, total: 50, value: 184_220_000, currency: "USD", lastRun: "20m ago", slaHours: 12, hoursToSla: 5 },
];

const tx = (id: string, ref: string, normalizedRef: string, date: string, amount: number, party: string, description: string, source: "A" | "B"): Transaction =>
  ({ id, reference: ref, normalizedRef, date, amount, party, description, source });

export const sampleTransactionsA: Transaction[] = [
  tx("A1", "INV-2101", "2101", "2026-11-04", 48250, "Globex Corp", "Invoice – Q4 services", "A"),
  tx("A2", "INV-2102", "2102", "2026-11-05", 12480, "Initech Ltd", "Annual subscription", "A"),
  tx("A3", "INV-2103", "2103", "2026-11-06", 96120, "Soylent Inc", "Bulk order – Nov", "A"),
  tx("A4", "INV-2104", "2104", "2026-11-08", 4280, "Hooli", "License renewal", "A"),
  tx("A5", "INV-2105", "2105", "2026-11-10", 22000, "Globex Corp", "Implementation Phase 2", "A"),
  tx("A6", "INV-2106", "2106", "2026-11-12", 1820, "Pied Piper", "Misc charges", "A"),
  tx("A7", "INV-2107", "2107", "2026-11-14", 7400, "Vandelay Industries", "Consulting", "A"),
  tx("A8", "INV-2108", "2108", "2026-11-18", 38600, "Initech Ltd", "Hardware reimbursement", "A"),
  tx("A9", "INV-2109", "2109", "2026-11-20", 5200, "Stark Industries", "Pilot fees", "A"),
  tx("A10", "INV-2110", "2110", "2026-11-22", 14200, "Wayne Enterprises", "Quarterly retainer", "A"),
  // Dr / Cr opposite-sign pairs so the "Dr vs Cr" and "Net Amount" rules
  // produce visible matches in a Test Run. A11 is a debit; B12 is the
  // matching credit. A12 / B13 form a second pair with a small variance.
  tx("A11", "JE-9001", "9001", "2026-11-23", 9500, "Globex Corp", "Dr — invoice booking", "A"),
  tx("A12", "JE-9002", "9002", "2026-11-24", 4300, "Initech Ltd", "Dr — service charge", "A"),
];

export const sampleTransactionsB: Transaction[] = [
  tx("B1", "2101", "2101", "2026-11-05", 48250, "Globex Corp", "Wire receipt", "B"),
  tx("B2", "GLB/2102", "2102", "2026-11-06", 12480, "Initech Ltd", "ACH receipt", "B"),
  tx("B3", "INV2103", "2103", "2026-11-07", 96100, "Soylent Inc", "Wire (short by 20)", "B"),
  tx("B4", "INV-2104A", "2104", "2026-11-09", 2140, "Hooli", "Partial payment 1/2", "B"),
  tx("B5", "INV-2104B", "2104", "2026-11-15", 2140, "Hooli", "Partial payment 2/2", "B"),
  tx("B6", "PAY-9901", "2105", "2026-11-11", 22000, "Globex", "Phase 2 settlement", "B"),
  tx("B7", "PAY-9902", "2107", "2026-11-15", 7400, "Vandelay Ind.", "Consulting payment", "B"),
  tx("B8", "INV-2108A", "2108", "2026-11-19", 18600, "Initech Ltd", "Reimbursement A", "B"),
  tx("B9", "INV-2108B", "2108", "2026-11-21", 20000, "Initech Ltd", "Reimbursement B", "B"),
  tx("B10", "INV-2110", "2110", "2026-11-24", 14200, "Wayne Ent.", "Retainer wire", "B"),
  tx("B11", "INV-2199", "2199", "2026-11-25", 3300, "Unknown payer", "Unidentified credit", "B"),
  // Counterparties to the A11 / A12 Dr entries — negative amounts so
  // "Dr vs Cr" passes the sign-flip gate and "Net Amount" matches |a|≈|b|.
  tx("B12", "JE-9001", "9001", "2026-11-24", -9500, "Globex Corp", "Cr — settlement", "B"),
  tx("B13", "JE-9002", "9002", "2026-11-25", -4300, "Initech Ltd", "Cr — adjustment", "B"),
];


export const sampleMatches: MatchRow[] = [
  {
    id: "M-001", type: "exact", confidence: 100, status: "auto",
    aSide: [sampleTransactionsA[0]], bSide: [sampleTransactionsB[0]], variance: 0,
    reasoning: ["Reference identical after normalization (2101)", "Amount exact match", "Date within tolerance (1d)"],
    features: [{ label: "Reference", weight: 0.45, value: "INV-2101 → 2101" }, { label: "Amount", weight: 0.4, value: "$48,250.00" }, { label: "Date Δ", weight: 0.15, value: "1 day" }],
  },
  {
    id: "M-002", type: "fuzzy", confidence: 96, status: "auto",
    aSide: [sampleTransactionsA[1]], bSide: [sampleTransactionsB[1]], variance: 0,
    reasoning: ["Prefix 'GLB/' stripped during normalization", "Amount exact, party fuzzy match (token-set 0.92)", "Within 1-day window"],
    features: [{ label: "Reference", weight: 0.35, value: "GLB/2102 → 2102" }, { label: "Amount", weight: 0.4, value: "$12,480.00" }, { label: "Party token-set", weight: 0.15, value: "0.92" }, { label: "Date Δ", weight: 0.1, value: "1 day" }],
  },
  {
    id: "M-003", type: "fuzzy", confidence: 88, status: "auto",
    aSide: [sampleTransactionsA[2]], bSide: [sampleTransactionsB[2]], variance: -20,
    reasoning: ["Reference normalized (INV2103 → 2103)", "Amount within 0.02% tolerance ($-20.00)", "Likely bank fee deduction"],
    features: [{ label: "Reference", weight: 0.4, value: "INV2103 → 2103" }, { label: "Amount Δ", weight: 0.35, value: "−$20.00 (0.02%)" }, { label: "Heuristic", weight: 0.25, value: "bank fee pattern" }],
  },
  {
    id: "M-004", type: "one_to_many", confidence: 92, status: "auto",
    aSide: [sampleTransactionsA[3]], bSide: [sampleTransactionsB[3], sampleTransactionsB[4]], variance: 0,
    reasoning: ["Two payments sum to invoice amount ($2,140 + $2,140 = $4,280)", "Suffixes A/B detected as installments", "Reference root identical"],
    features: [{ label: "Sum match", weight: 0.5, value: "$4,280.00" }, { label: "Reference root", weight: 0.3, value: "2104" }, { label: "Installment heuristic", weight: 0.2, value: "A/B suffix" }],
  },
  {
    id: "M-005", type: "fuzzy", confidence: 81, status: "review",
    aSide: [sampleTransactionsA[4]], bSide: [sampleTransactionsB[5]], variance: 0,
    reasoning: ["Reference dissimilar (PAY-9901) but party + amount + period match", "Likely customer-side payment ID"],
    features: [{ label: "Reference", weight: 0.1, value: "PAY-9901 ↔ 2105" }, { label: "Amount", weight: 0.5, value: "$22,000.00" }, { label: "Party", weight: 0.25, value: "Globex" }, { label: "Date Δ", weight: 0.15, value: "1 day" }],
  },
  {
    id: "M-006", type: "many_to_one", confidence: 90, status: "auto",
    aSide: [sampleTransactionsA[7]], bSide: [sampleTransactionsB[7], sampleTransactionsB[8]], variance: 0,
    reasoning: ["Two reimbursements ($18,600 + $20,000) match single invoice $38,600", "Same party, sequential dates"],
    features: [{ label: "Sum match", weight: 0.55, value: "$38,600" }, { label: "Reference root", weight: 0.25, value: "2108" }, { label: "Party", weight: 0.2, value: "Initech" }],
  },
  {
    id: "M-007", type: "exact", confidence: 100, status: "auto",
    aSide: [sampleTransactionsA[9]], bSide: [sampleTransactionsB[9]], variance: 0,
    reasoning: ["Reference exact (INV-2110)", "Amount exact ($14,200)", "Party fuzzy 0.95"],
    features: [{ label: "Reference", weight: 0.5, value: "INV-2110" }, { label: "Amount", weight: 0.4, value: "$14,200" }, { label: "Date Δ", weight: 0.1, value: "2 days" }],
  },
  {
    id: "M-008", type: "suggested", confidence: 64, status: "review",
    aSide: [sampleTransactionsA[6]], bSide: [sampleTransactionsB[6]], variance: 0,
    reasoning: ["Customer-side ref (PAY-9902) not deterministic", "Party token-set 0.78", "Amount exact ($7,400)"],
    features: [{ label: "Reference", weight: 0.05, value: "PAY-9902 ↔ 2107" }, { label: "Amount", weight: 0.55, value: "$7,400" }, { label: "Party", weight: 0.25, value: "0.78" }, { label: "Date Δ", weight: 0.15, value: "1 day" }],
  },
];

export const exceptions: ExceptionItem[] = [
  {
    id: "EXC-1041", title: "Unidentified credit – $3,300 (Citi Operating)",
    entity: "ACME-US", reconId: "REC-2611-003", reconName: "Bank – Citi Operating",
    rootCause: "missing_entry", priority: "high", status: "investigating",
    impact: 3300, currency: "USD", ageDays: 4, owner: "S. Reynolds", assignee: "J. Park",
    aiConfidence: 86,
    suggestion: "Likely customer payment from Wayne Enterprises (ref mismatch).",
    suggestionDetail: "Amount $3,300 matches an open AR invoice INV-2199 from Wayne Enterprises (entity ACME-US). Bank narration 'Unknown payer' contains tokens overlapping with 'Wayne'. Recommend posting cash receipt against INV-2199 and routing to Controller for approval.",
    transactions: [sampleTransactionsB[10]],
    comments: [
      { id: "c1", author: "AI Copilot", role: "analyst", at: "2h ago", text: "Pattern matches 4 prior occurrences from Wayne Enterprises wire payments." },
      { id: "c2", author: "J. Park", role: "manager", at: "1h ago", text: "Confirming with bank treasury team." },
    ],
    approvalChain: [
      { level: 1, role: "Analyst", user: "J. Park", status: "approved", at: "1h ago" },
      { level: 2, role: "Controller", user: "S. Reynolds", status: "pending" },
      { level: 3, role: "CFO", user: "P. Mehta", status: "waiting" },
    ],
    attachments: [{ name: "Citi_stmt_Nov22.pdf", size: "412 KB", type: "pdf" }],
    createdAt: "2026-11-22",
  },
  {
    id: "EXC-1042", title: "FX revaluation gap – IC US↔India",
    entity: "ACME-IN", reconId: "REC-2611-004", reconName: "IC – US ↔ India",
    rootCause: "fx_revaluation", priority: "critical", status: "open",
    impact: 184_220, currency: "USD", ageDays: 6, owner: "A. Kulkarni", assignee: "A. Kulkarni",
    aiConfidence: 92,
    suggestion: "Post FX revaluation entry of $184,220 at month-end rate 83.42.",
    suggestionDetail: "Spot rate moved from 82.10 → 83.42 between Nov 1 and Nov 30. Outstanding intercompany payable of ₹15.36 Cr translates to a revaluation difference of $184,220. Suggest standard JE: Dr FX Loss / Cr IC Payable.",
    transactions: [],
    comments: [{ id: "c3", author: "AI Copilot", role: "analyst", at: "1d ago", text: "Detected via predictive close-risk model (recurring monthly pattern)." }],
    approvalChain: [
      { level: 1, role: "Analyst", user: "A. Kulkarni", status: "pending" },
      { level: 2, role: "Controller", user: "S. Reynolds", status: "waiting" },
    ],
    attachments: [{ name: "FX_rates_Nov26.xlsx", size: "84 KB", type: "xlsx" }],
    createdAt: "2026-11-20",
  },
  {
    id: "EXC-1043", title: "Duplicate payment suspected – Initech Ltd",
    entity: "ACME-US", reconId: "REC-2611-002", reconName: "AP – Vendor master",
    rootCause: "duplicate", priority: "high", status: "pending_approval",
    impact: 18_600, currency: "USD", ageDays: 2, owner: "J. Park", assignee: "J. Park",
    aiConfidence: 78,
    suggestion: "Hold payment INV-2108A pending vendor confirmation.",
    suggestionDetail: "Two payments to Initech Ltd ($18,600 and $20,000) reference the same invoice root '2108'. While split-payment patterns exist, vendor invoice INV-2108 is for $38,600 — suggesting these are valid installments. AI confidence is moderate; recommend manual confirmation.",
    transactions: [sampleTransactionsB[7], sampleTransactionsB[8]],
    comments: [{ id: "c4", author: "AI Copilot", role: "analyst", at: "5h ago", text: "Cross-check with vendor portal recommended." }],
    approvalChain: [
      { level: 1, role: "Analyst", user: "J. Park", status: "approved", at: "4h ago" },
      { level: 2, role: "Controller", user: "S. Reynolds", status: "pending" },
    ],
    attachments: [],
    createdAt: "2026-11-24",
  },
  {
    id: "EXC-1044", title: "Reference mismatch – PAY-9902 ↔ INV-2107",
    entity: "ACME-US", reconId: "REC-2611-001", reconName: "AR – Top 50 customers",
    rootCause: "reference_mismatch", priority: "medium", status: "open",
    impact: 7400, currency: "USD", ageDays: 1, owner: "S. Reynolds", assignee: "J. Park",
    aiConfidence: 64,
    suggestion: "Apply reference normalization rule: PAY-99* → invoice via amount+party.",
    suggestionDetail: "Customer Vandelay Industries uses internal payment IDs (PAY-99**). Amount and party match INV-2107 with confidence 0.78. Adding a learned normalization rule will auto-resolve future occurrences.",
    transactions: [sampleTransactionsA[6], sampleTransactionsB[6]],
    comments: [],
    approvalChain: [
      { level: 1, role: "Analyst", user: "J. Park", status: "pending" },
    ],
    attachments: [],
    createdAt: "2026-11-25",
  },
  {
    id: "EXC-1045", title: "Timing difference – APAC distributor wire",
    entity: "ACME-APAC", reconId: "REC-2611-010", reconName: "AR – APAC distributors",
    rootCause: "timing", priority: "low", status: "open",
    impact: 42_000, currency: "SGD", ageDays: 3, owner: "W. Tan", assignee: "W. Tan",
    aiConfidence: 89,
    suggestion: "Hold for next-month rollover; expected clearing 2026-12-02.",
    suggestionDetail: "SWIFT MT103 confirms wire initiated Nov 28; ETA per corridor SLA is T+3 business days. No action required; AI will auto-clear once posted.",
    transactions: [], comments: [], attachments: [],
    approvalChain: [{ level: 1, role: "Analyst", user: "W. Tan", status: "pending" }],
    createdAt: "2026-11-23",
  },
  {
    id: "EXC-1046", title: "Amount variance – Soylent Inc ($-20.00)",
    entity: "ACME-US", reconId: "REC-2611-001", reconName: "AR – Top 50 customers",
    rootCause: "amount_variance", priority: "low", status: "resolved",
    impact: 20, currency: "USD", ageDays: 0, owner: "S. Reynolds", assignee: "J. Park",
    aiConfidence: 97,
    suggestion: "Auto-resolved as bank fee (within $25 tolerance).",
    suggestionDetail: "Variance of $20 below tolerance threshold ($25). Bank fee pattern recognized. Reconciliation closed automatically.",
    transactions: [sampleTransactionsA[2], sampleTransactionsB[2]],
    comments: [{ id: "c5", author: "AI Copilot", role: "analyst", at: "8h ago", text: "Auto-resolved via tolerance rule TR-014." }],
    approvalChain: [{ level: 1, role: "System", user: "AI", status: "approved", at: "8h ago" }],
    attachments: [],
    createdAt: "2026-11-26",
  },
];

export const auditEvents: AuditEvent[] = [
  { id: "A-9001", at: "2026-11-26T14:22:00Z", actor: { name: "AI Copilot", role: "ai" }, action: "Auto-matched 1,842 transactions", target: "REC-2611-001", category: "match", entity: "ACME-US" },
  { id: "A-9002", at: "2026-11-26T14:08:00Z", actor: { name: "S. Reynolds", role: "controller" }, action: "Approved exception", target: "EXC-1046", category: "approval", entity: "ACME-US", before: { status: "pending_approval" }, after: { status: "resolved" } },
  { id: "A-9003", at: "2026-11-26T13:51:00Z", actor: { name: "J. Park", role: "manager" }, action: "Added comment", target: "EXC-1041", category: "exception", entity: "ACME-US" },
  { id: "A-9004", at: "2026-11-26T11:12:00Z", actor: { name: "AI Copilot", role: "ai" }, action: "Detected duplicate payment risk", target: "EXC-1043", category: "exception", entity: "ACME-US" },
  { id: "A-9005", at: "2026-11-26T10:04:00Z", actor: { name: "A. Kulkarni", role: "manager" }, action: "Uploaded source file", target: "intercompany_us_in_nov26.xlsx", category: "upload", entity: "ACME-IN" },
  { id: "A-9006", at: "2026-11-25T18:30:00Z", actor: { name: "P. Mehta", role: "cfo" }, action: "Viewed CFO close dashboard", target: "Dashboard", category: "auth" },
  { id: "A-9007", at: "2026-11-25T17:42:00Z", actor: { name: "AI Copilot", role: "ai" }, action: "Learned normalization rule", target: "PAY-99* → INV-*", category: "config", entity: "ACME-US" },
  { id: "A-9008", at: "2026-11-25T16:11:00Z", actor: { name: "L. Janssen", role: "manager" }, action: "Reassigned exception", target: "EXC-1044", category: "exception", entity: "ACME-EMEA" },
  { id: "A-9009", at: "2026-11-25T14:00:00Z", actor: { name: "System", role: "system" }, action: "SLA breach alert", target: "REC-2611-004", category: "config", entity: "ACME-IN" },
  { id: "A-9010", at: "2026-11-25T09:20:00Z", actor: { name: "W. Tan", role: "manager" }, action: "Re-ran AI fuzzy match", target: "REC-2611-010", category: "match", entity: "ACME-APAC" },
];

export const closeTrend = [
  { month: "Aug", complete: 78, target: 90 },
  { month: "Sep", complete: 84, target: 90 },
  { month: "Oct", complete: 88, target: 90 },
  { month: "Nov", complete: 71, target: 92 },
];

export const aiInsights = [
  { tone: "warning" as const, text: "3 entities trending late vs October — APAC drives 62% of variance.", impact: "$184K at risk" },
  { tone: "info" as const, text: "Auto-match rate up to 93.4% this month (+4.1pp) thanks to learned rule PAY-99* → INV-*.", impact: "+1,840 hours saved" },
  { tone: "danger" as const, text: "IC US↔India SLA breached by 4 hrs. Predictive risk score: 0.82.", impact: "Critical" },
  { tone: "success" as const, text: "Bank reconciliations complete across 4 of 6 entities. Citi & DBS pending.", impact: "On track" },
];
