import { corsHeaders, getUserClient, json } from "../_shared/recon.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET" && req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const ctx = await getUserClient(req);
  if (ctx instanceof Response) return ctx;
  const { supabase, orgId } = ctx;

  // Transactions stats
  const { data: txAgg } = await supabase.from("transactions")
    .select("status, txn_date, amount").eq("organization_id", orgId).limit(50000);
  const total = txAgg?.length ?? 0;
  const matched = txAgg?.filter((t) => t.status === "matched").length ?? 0;
  const exception = txAgg?.filter((t) => t.status === "exception").length ?? 0;
  const open = total - matched - exception;
  const autoMatchPct = total ? Math.round((matched / total) * 100) : 0;
  const completionPct = total ? Math.round(((matched + exception) / total) * 100) : 0;

  // Aging buckets (days since txn_date for open + exception)
  const now = Date.now();
  const buckets = { "0-7": 0, "8-30": 0, "31-60": 0, "60+": 0 } as Record<string, number>;
  for (const t of txAgg ?? []) {
    if (t.status === "matched" || !t.txn_date) continue;
    const days = Math.floor((now - new Date(t.txn_date).getTime()) / 86400000);
    if (days <= 7) buckets["0-7"]++;
    else if (days <= 30) buckets["8-30"]++;
    else if (days <= 60) buckets["31-60"]++;
    else buckets["60+"]++;
  }

  // Matches by status
  const { data: mAgg } = await supabase.from("matches")
    .select("status, confidence_score, rule_id").eq("organization_id", orgId).limit(50000);
  const matchByStatus = { auto: 0, review: 0, accepted: 0, rejected: 0 } as Record<string, number>;
  let confSum = 0;
  for (const m of mAgg ?? []) {
    matchByStatus[m.status as string] = (matchByStatus[m.status as string] ?? 0) + 1;
    confSum += m.confidence_score ?? 0;
  }
  const avgConfidence = mAgg?.length ? Math.round(confSum / mAgg.length) : 0;

  // Rule health
  const { data: rules } = await supabase.from("rules")
    .select("id,name,active,priority").eq("organization_id", orgId);
  const { data: tel } = await supabase.from("rule_telemetry")
    .select("rule_id,uses,accepts,rejects,overrides,sum_confidence,last_used_at")
    .eq("organization_id", orgId);
  const telMap = new Map((tel ?? []).map((t) => [t.rule_id, t]));
  const ruleHealth = (rules ?? []).map((r) => {
    const t = telMap.get(r.id);
    const uses = t?.uses ?? 0;
    const accepts = t?.accepts ?? 0;
    const rejects = t?.rejects ?? 0;
    const overrides = t?.overrides ?? 0;
    const decided = accepts + rejects;
    const successRate = decided ? accepts / decided : 0;
    const overrideRate = uses ? overrides / uses : 0;
    const avgConf = uses ? (t!.sum_confidence ?? 0) / uses : 0;
    const usageBoost = Math.min(1, uses / 25);
    const score = Math.round(successRate * 55 + (1 - overrideRate) * 20 + (avgConf / 100) * 15 + usageBoost * 10);
    let band: "excellent" | "healthy" | "watch" | "at_risk" | "unused" =
      uses === 0 ? "unused" : score >= 85 ? "excellent" : score >= 70 ? "healthy" : score >= 50 ? "watch" : "at_risk";
    const flags: string[] = [];
    if (decided >= 5 && successRate < 0.5) flags.push("low_accuracy");
    if (uses >= 5 && overrideRate > 0.3) flags.push("high_override");
    if (uses === 0 && r.active) flags.push("inefficient");
    return {
      rule_id: r.id, name: r.name, active: r.active, priority: r.priority,
      uses, accepts, rejects, overrides, success_rate: successRate, override_rate: overrideRate,
      avg_confidence: Math.round(avgConf), score, band, flags, last_used_at: t?.last_used_at ?? null,
    };
  });

  // Exception breakdown
  const { data: exAgg } = await supabase.from("exceptions_v2")
    .select("category,status").eq("organization_id", orgId).limit(50000);
  const exceptionByCategory: Record<string, number> = {};
  for (const e of exAgg ?? []) exceptionByCategory[e.category] = (exceptionByCategory[e.category] ?? 0) + 1;

  return json({
    transactions: { total, matched, exception, open },
    auto_match_pct: autoMatchPct,
    completion_pct: completionPct,
    aging: buckets,
    matches: { by_status: matchByStatus, avg_confidence: avgConfidence, total: mAgg?.length ?? 0 },
    exceptions: { total: exAgg?.length ?? 0, by_category: exceptionByCategory },
    rule_health: ruleHealth.sort((a, b) => b.score - a.score),
  });
});
