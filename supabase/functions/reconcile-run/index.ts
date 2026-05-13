import { corsHeaders, getUserClient, json, normalizeReference } from "../_shared/recon.ts";

interface Rule {
  id: string;
  name: string;
  type: "exact_match" | "transformation_match" | "tolerance_match" | "aggregation_match";
  conditions: { amount_tolerance?: number; date_window?: number; entity?: string; min_score?: number };
  priority: number;
  scope: { kind: "global" | "vendor" | "account"; value?: string };
  active: boolean;
}

interface Tx {
  id: string;
  side: "A" | "B";
  reference: string | null;
  normalized_ref: string | null;
  amount: number | null;
  txn_date: string | null;
  entity: string | null;
  party: string | null;
}

const W_REF = 0.45, W_AMT = 0.30, W_DATE = 0.15, W_ENT = 0.10;

function refSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) return 0.85;
  // Levenshtein-lite
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
  return 1 - dp[m][n] / Math.max(m, n);
}

function amountScore(a: number, b: number, tol: number): number {
  const diff = Math.abs(a - b);
  const allowed = Math.max(tol, Math.abs(a) * 0.001);
  if (diff <= allowed) return 1;
  return Math.max(0, 1 - diff / Math.max(Math.abs(a), Math.abs(b), 1));
}

function dateScore(a: string, b: string, windowDays: number): number {
  const da = new Date(a).getTime(), db = new Date(b).getTime();
  const days = Math.abs((da - db) / 86400000);
  if (days === 0) return 1;
  if (days <= windowDays) return 1 - days / (windowDays * 2);
  return Math.max(0, 1 - days / 60);
}

function entityScore(a: string | null, b: string | null): number {
  if (!a || !b) return 0.5;
  return a === b ? 1 : 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const ctx = await getUserClient(req);
  if (ctx instanceof Response) return ctx;
  const { supabase, userId, orgId } = ctx;

  // Load active rules in priority order
  const { data: rules, error: rulesErr } = await supabase
    .from("rules").select("*")
    .eq("organization_id", orgId).eq("active", true)
    .order("priority", { ascending: false });
  if (rulesErr) return json({ error: rulesErr.message }, 400);

  // Load open transactions both sides
  const { data: txns, error: txErr } = await supabase
    .from("transactions").select("id,side,reference,normalized_ref,amount,txn_date,entity,party")
    .eq("organization_id", orgId).eq("status", "open").limit(5000);
  if (txErr) return json({ error: txErr.message }, 400);

  const sideA = (txns ?? []).filter((t) => t.side === "A") as Tx[];
  const sideB = (txns ?? []).filter((t) => t.side === "B") as Tx[];
  const consumed = new Set<string>();

  const matchRows: Record<string, unknown>[] = [];
  const matchLogRows: Record<string, unknown>[] = [];
  const telemetry = new Map<string, { uses: number; sum_conf: number }>();

  for (const rule of (rules ?? []) as Rule[]) {
    const tol = rule.conditions?.amount_tolerance ?? 0.01;
    const dw = rule.conditions?.date_window ?? 7;
    const minScore = rule.conditions?.min_score ?? 60;

    for (const a of sideA) {
      if (consumed.has(a.id)) continue;
      // scope filter
      if (rule.scope?.kind === "vendor" && rule.scope.value && a.party !== rule.scope.value) continue;
      if (rule.scope?.kind === "account" && rule.scope.value && a.entity !== rule.scope.value) continue;

      let best: { b: Tx; score: number; signals: Record<string, number>; transformations: string[] } | null = null;
      const competing: { id: string; score: number }[] = [];

      for (const b of sideB) {
        if (consumed.has(b.id)) continue;
        if (rule.scope?.kind === "vendor" && rule.scope.value && b.party !== rule.scope.value) continue;
        if (rule.scope?.kind === "account" && rule.scope.value && b.entity !== rule.scope.value) continue;

        const transformations: string[] = [];
        let aRef = a.normalized_ref ?? "";
        let bRef = b.normalized_ref ?? "";

        if (rule.type === "transformation_match") {
          const aRef2 = normalizeReference(aRef);
          const bRef2 = normalizeReference(bRef);
          if (aRef2 !== aRef) transformations.push(`A: ${aRef} → ${aRef2}`);
          if (bRef2 !== bRef) transformations.push(`B: ${bRef} → ${bRef2}`);
          aRef = aRef2; bRef = bRef2;
        }
        if (rule.type === "exact_match" && aRef !== bRef) continue;

        const refS = refSimilarity(aRef, bRef);
        const amtS = a.amount != null && b.amount != null ? amountScore(a.amount, b.amount, tol) : 0;
        const dateS = a.txn_date && b.txn_date ? dateScore(a.txn_date, b.txn_date, dw) : 0;
        const entS = entityScore(a.entity, b.entity);

        // Hard gates
        if (rule.type === "tolerance_match" && a.amount != null && b.amount != null) {
          if (Math.abs(a.amount - b.amount) > tol * 10) continue;
        }
        if (a.txn_date && b.txn_date) {
          const days = Math.abs((new Date(a.txn_date).getTime() - new Date(b.txn_date).getTime()) / 86400000);
          if (days > dw * 4) continue;
        }

        const composite = (refS * W_REF + amtS * W_AMT + dateS * W_DATE + entS * W_ENT) * 100;
        competing.push({ id: b.id, score: Math.round(composite) });
        if (!best || composite > best.score) {
          best = { b, score: composite, signals: { reference: refS, amount: amtS, date: dateS, entity: entS }, transformations };
        }
      }

      if (best && best.score >= minScore) {
        consumed.add(a.id); consumed.add(best.b.id);
        const conf = Math.round(best.score);
        const matchId = crypto.randomUUID();
        matchRows.push({
          id: matchId,
          organization_id: orgId,
          transaction_ids: [a.id, best.b.id],
          match_type: "one_to_one",
          rule_id: rule.id,
          confidence_score: conf,
          status: conf >= 90 ? "auto" : "review",
        });
        matchLogRows.push({
          organization_id: orgId,
          match_id: matchId,
          signals: {
            weights: { reference: W_REF, amount: W_AMT, date: W_DATE, entity: W_ENT },
            scores: best.signals,
            transformations: best.transformations,
            competing: competing.sort((x, y) => y.score - x.score).slice(0, 5),
            rule_type: rule.type,
          },
          explanation: `Rule "${rule.name}" matched on reference (${(best.signals.reference * 100).toFixed(0)}%), amount (${(best.signals.amount * 100).toFixed(0)}%), date (${(best.signals.date * 100).toFixed(0)}%), entity (${(best.signals.entity * 100).toFixed(0)}%) → confidence ${conf}%.`,
        });
        const t = telemetry.get(rule.id) ?? { uses: 0, sum_conf: 0 };
        telemetry.set(rule.id, { uses: t.uses + 1, sum_conf: t.sum_conf + conf });
      }
    }
  }

  // Persist matches + logs
  if (matchRows.length) {
    const { error: mErr } = await supabase.from("matches").insert(matchRows);
    if (mErr) return json({ error: mErr.message }, 400);
    const { error: mlErr } = await supabase.from("match_logs").insert(matchLogRows);
    if (mlErr) return json({ error: mlErr.message }, 400);
    await supabase.from("transactions").update({ status: "matched" }).in("id", Array.from(consumed));
  }

  // Exceptions for unmatched
  const exRows = (txns ?? []).filter((t) => !consumed.has(t.id)).map((t) => ({
    organization_id: orgId,
    transaction_id: t.id,
    category: "investigation_required",
    reason: "No matching counterparty above confidence threshold",
    status: "open",
  }));
  if (exRows.length) {
    await supabase.from("exceptions_v2").insert(exRows);
    await supabase.from("transactions").update({ status: "exception" }).in("id", exRows.map((e) => e.transaction_id));
  }

  // Telemetry upsert
  for (const [rule_id, t] of telemetry) {
    const { data: existing } = await supabase.from("rule_telemetry")
      .select("id,uses,sum_confidence").eq("organization_id", orgId).eq("rule_id", rule_id).maybeSingle();
    if (existing) {
      await supabase.from("rule_telemetry").update({
        uses: existing.uses + t.uses,
        sum_confidence: existing.sum_confidence + t.sum_conf,
        last_used_at: new Date().toISOString(),
      }).eq("id", existing.id);
    } else {
      await supabase.from("rule_telemetry").insert({
        organization_id: orgId, rule_id, uses: t.uses, sum_confidence: t.sum_conf, last_used_at: new Date().toISOString(),
      });
    }
  }

  await supabase.from("audit_events").insert({
    organization_id: orgId, actor: userId, action: "reconcile_run",
    details: { matches: matchRows.length, exceptions: exRows.length, rules: rules?.length ?? 0 },
  });

  return json({
    matches: matchRows.length,
    exceptions: exRows.length,
    rules_evaluated: rules?.length ?? 0,
    avg_confidence: matchRows.length ? Math.round(matchRows.reduce((s, m) => s + (m.confidence_score as number), 0) / matchRows.length) : 0,
  });
});
