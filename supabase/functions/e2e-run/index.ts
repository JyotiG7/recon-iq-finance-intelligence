// Admin-only end-to-end test runner. Runs the ReconIQ pipeline as the
// authenticated super-admin caller against their own active org with a
// per-run namespace, then cleans everything up via the service role.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders, json } from "../_shared/recon.ts";

interface Step {
  name: string;
  status: "pass" | "fail" | "skip";
  durationMs: number;
  message?: string;
  data?: unknown;
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

async function callFn(
  name: string,
  token: string,
  init: { method?: string; body?: unknown; query?: Record<string, string> } = {},
) {
  const qs = init.query ? "?" + new URLSearchParams(init.query).toString() : "";
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}${qs}`, {
    method: init.method ?? "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: ANON,
      Authorization: `Bearer ${token}`,
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  let body: unknown = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: res.status, body: body as any };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const auth = req.headers.get("Authorization");
  if (!auth) return json({ error: "missing authorization" }, 401);
  const token = auth.replace(/^Bearer\s+/i, "");

  // Resolve caller
  const userClient = createClient(SUPABASE_URL, ANON, {
    global: { headers: { Authorization: auth } },
  });
  const { data: u, error: uErr } = await userClient.auth.getUser();
  if (uErr || !u.user) return json({ error: "invalid token" }, 401);
  const userId = u.user.id;

  // Super admin gate (service role bypasses RLS)
  const svc = createClient(SUPABASE_URL, SERVICE);
  const { data: roleRow } = await svc
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "super_admin")
    .maybeSingle();
  if (!roleRow) return json({ error: "forbidden" }, 403);

  const { data: profile } = await svc
    .from("profiles")
    .select("active_organization_id")
    .eq("id", userId)
    .maybeSingle();
  const orgId = profile?.active_organization_id as string | undefined;
  if (!orgId) return json({ error: "no active organization" }, 400);

  const NS = `e2e-${crypto.randomUUID().slice(0, 8)}`;
  const steps: Step[] = [];
  const run = async (name: string, fn: () => Promise<{ ok: boolean; message?: string; data?: unknown }>) => {
    const start = Date.now();
    try {
      const r = await fn();
      steps.push({ name, status: r.ok ? "pass" : "fail", durationMs: Date.now() - start, message: r.message, data: r.data });
    } catch (e) {
      steps.push({ name, status: "fail", durationMs: Date.now() - start, message: String((e as Error)?.message ?? e) });
    }
  };

  let ruleId: string | null = null;
  let uvAId: string | null = null;
  let uvBId: string | null = null;
  let firstMatchId: string | null = null;

  // 1. Create rule
  await run("Create rule (transformation_match)", async () => {
    const r = await callFn("rules-crud", token, {
      body: {
        action: "create",
        rule: {
          name: `${NS}-rule`,
          type: "transformation_match",
          priority: 100,
          active: true,
          conditions: { amount_tolerance: 0.05, date_window: 4, min_score: 60 },
          scope: { kind: "global" },
        },
      },
    });
    ruleId = r.body?.rule?.id ?? null;
    return { ok: r.status === 200 && !!ruleId, message: r.status !== 200 ? JSON.stringify(r.body) : undefined, data: { ruleId } };
  });

  // 2. Reject missing-auth
  await run("ingest-transactions rejects missing auth (401)", async () => {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/ingest-transactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON },
      body: JSON.stringify({ side: "A", source_file: NS, rows: [] }),
    });
    await res.text();
    return { ok: res.status === 401, message: res.status !== 401 ? `expected 401, got ${res.status}` : undefined };
  });

  // 3. Ingest bad side (400)
  await run("ingest-transactions rejects bad side (400)", async () => {
    const r = await callFn("ingest-transactions", token, { body: { side: "Z", source_file: NS, rows: [] } });
    return { ok: r.status === 400, message: r.status !== 400 ? `expected 400, got ${r.status}` : undefined };
  });

  // 4. Ingest A
  const sideA = [
    { reference: `${NS}-INV-1001`, amount: 1500, date: "2026-01-15", entity: "ACME-US", party: "Vendor A" },
    { reference: `${NS}-INV-1002`, amount: 2750.5, date: "2026-01-16", entity: "ACME-US", party: "Vendor B" },
    { reference: `${NS}-INV-1003`, amount: 980, date: "2026-01-17", entity: "ACME-US", party: "Vendor C" },
    { reference: `${NS}-ORPHAN-A`, amount: 100, date: "2026-01-20", entity: "ACME-US", party: "Vendor X" },
    { reference: "", amount: 50, date: "2026-01-21", entity: "ACME-US", party: "Bad" },
  ];
  await run("Ingest side A", async () => {
    const r = await callFn("ingest-transactions", token, { body: { side: "A", source_file: NS, rows: sideA } });
    uvAId = r.body?.upload_version_id ?? null;
    const inserted = r.body?.inserted ?? 0;
    return { ok: r.status === 200 && inserted >= 4, message: r.status !== 200 ? JSON.stringify(r.body) : `inserted=${inserted}, invalid=${r.body?.invalid}`, data: r.body };
  });

  // 5. Ingest B
  const sideB = [
    { reference: `${NS}-INV-1001`, amount: 1500, date: "2026-01-15", entity: "ACME-US", party: "Vendor A" },
    { reference: `${NS}-INV-1002`, amount: 2750.5, date: "2026-01-17", entity: "ACME-US", party: "Vendor B" },
    { reference: `${NS}-INV-1003`, amount: 981, date: "2026-01-17", entity: "ACME-US", party: "Vendor C" },
    { reference: `${NS}-ORPHAN-B`, amount: 200, date: "2026-01-22", entity: "ACME-US", party: "Vendor Y" },
  ];
  await run("Ingest side B", async () => {
    const r = await callFn("ingest-transactions", token, { body: { side: "B", source_file: NS, rows: sideB } });
    uvBId = r.body?.upload_version_id ?? null;
    return { ok: r.status === 200 && (r.body?.inserted ?? 0) >= 4, message: r.status !== 200 ? JSON.stringify(r.body) : `inserted=${r.body?.inserted}`, data: r.body };
  });

  // 6. Reconcile
  await run("Reconcile run", async () => {
    const r = await callFn("reconcile-run", token, { body: {} });
    const matches = r.body?.matches ?? r.body?.matches_created ?? 0;
    return { ok: r.status === 200 && matches >= 1, message: r.status !== 200 ? JSON.stringify(r.body) : `matches=${matches}`, data: r.body };
  });

  // 7. Find a match in our namespace
  await run("Locate namespaced match", async () => {
    if (!uvAId) return { ok: false, message: "no upload version" };
    const { data: txns } = await svc.from("transactions").select("id").eq("upload_version_id", uvAId);
    const ids = (txns ?? []).map((t: { id: string }) => t.id);
    if (!ids.length) return { ok: false, message: "no A txns" };
    const { data: matches } = await svc
      .from("matches").select("id,transaction_ids,status,confidence")
      .eq("organization_id", orgId).overlaps("transaction_ids", ids).limit(5);
    firstMatchId = matches?.[0]?.id ?? null;
    return { ok: !!firstMatchId, message: firstMatchId ? undefined : "no namespaced match", data: { count: matches?.length ?? 0, firstMatchId } };
  });

  // 8. Explain
  await run("Explain match", async () => {
    if (!firstMatchId) return { ok: false, message: "no match id" };
    const r = await callFn("matches-explain", token, { method: "GET", query: { id: firstMatchId } });
    const ok = r.status === 200 && !!r.body?.match;
    return { ok, message: ok ? `signals=${Object.keys(r.body?.signals ?? {}).length}` : JSON.stringify(r.body) };
  });

  // 9. Approve
  await run("Approve match", async () => {
    if (!firstMatchId) return { ok: false, message: "no match id" };
    const r = await callFn("match-actions", token, { body: { match_id: firstMatchId, action: "approve" } });
    return { ok: r.status === 200, message: r.status !== 200 ? JSON.stringify(r.body) : undefined };
  });

  // 10. Dashboard
  await run("Dashboard metrics", async () => {
    const r = await callFn("dashboard", token, { body: {} });
    const total = r.body?.transactions?.total;
    return { ok: r.status === 200 && typeof total === "number", message: r.status !== 200 ? JSON.stringify(r.body) : `txns.total=${total}`, data: { transactions: r.body?.transactions, matches: r.body?.matches } };
  });

  // 11. Cleanup (service role)
  await run("Cleanup namespace", async () => {
    const uvIds = [uvAId, uvBId].filter(Boolean) as string[];
    if (uvIds.length) {
      const { data: txns } = await svc.from("transactions").select("id").in("upload_version_id", uvIds);
      const txIds = (txns ?? []).map((t: { id: string }) => t.id);
      if (txIds.length) {
        await svc.from("exceptions_v2").delete().in("transaction_id", txIds);
        const { data: matches } = await svc.from("matches").select("id").overlaps("transaction_ids", txIds);
        const mIds = (matches ?? []).map((m: { id: string }) => m.id);
        if (mIds.length) {
          await svc.from("match_actions").delete().in("match_id", mIds);
          await svc.from("match_logs").delete().in("match_id", mIds);
          await svc.from("matches").delete().in("id", mIds);
        }
        await svc.from("transactions").delete().in("id", txIds);
      }
      await svc.from("upload_versions").delete().in("id", uvIds);
    }
    if (ruleId) {
      await svc.from("rule_telemetry").delete().eq("rule_id", ruleId);
      await svc.from("rule_logs").delete().eq("rule_id", ruleId);
      await svc.from("rules").delete().eq("id", ruleId);
    }
    return { ok: true };
  });

  const summary = {
    namespace: NS,
    total: steps.length,
    passed: steps.filter((s) => s.status === "pass").length,
    failed: steps.filter((s) => s.status === "fail").length,
    durationMs: steps.reduce((a, s) => a + s.durationMs, 0),
  };
  return json({ summary, steps, orgId });
});
