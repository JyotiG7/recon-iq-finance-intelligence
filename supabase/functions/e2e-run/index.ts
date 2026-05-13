// Admin-only end-to-end test runner.
//
// Safeguards (defense in depth — destructive operations MUST never touch
// real verified-organization data):
//   1. Caller must be a super_admin.
//   2. Caller must send header `x-e2e-confirm: destructive`.
//   3. Active organization must be in the env allow-list `E2E_ALLOWED_ORG_IDS`
//      (comma-separated UUIDs). If the env var is unset, the org may only
//      be used when its kyc_status != 'verified' AND its slug begins with
//      `e2e-` (sandbox naming convention).
//   4. Namespace prefix `e2e-<uuid>` is generated per run; every created
//      entity is verified to carry that namespace before its id is recorded.
//   5. Baseline row counts (transactions, matches, rules, upload_versions,
//      exceptions_v2) are captured for the org BEFORE any work runs.
//   6. Cleanup deletes are always scoped with `organization_id = orgId`
//      AND filtered by namespaced upload_version_ids / ruleId. The function
//      will NOT issue an unscoped delete under any circumstance.
//   7. Post-cleanup verification: row counts are re-read; if non-namespaced
//      drift is detected, the run is marked as failed and the drift is
//      surfaced in the response.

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
const ALLOW_LIST = (Deno.env.get("E2E_ALLOWED_ORG_IDS") ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

async function countRows(svc: any, table: string, orgId: string): Promise<number> {
  const { count } = await svc
    .from(table)
    .select("id", { head: true, count: "exact" })
    .eq("organization_id", orgId);
  return count ?? 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  // Safeguard #2 — destructive confirmation header
  const confirm = req.headers.get("x-e2e-confirm");
  if (confirm !== "destructive") {
    return json({ error: "missing or invalid x-e2e-confirm header (expected: destructive)" }, 400);
  }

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

  // Safeguard #1 — super-admin gate
  const svc = createClient(SUPABASE_URL, SERVICE);
  const { data: roleRow } = await svc
    .from("platform_roles")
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
  if (!orgId || !UUID_RE.test(orgId)) return json({ error: "no valid active organization" }, 400);

  const { data: org } = await svc
    .from("organizations")
    .select("id, slug, name, kyc_status")
    .eq("id", orgId)
    .maybeSingle();
  if (!org) return json({ error: "organization not found" }, 404);

  // Safeguard #3 — org allow-list
  let allowed = false;
  let guardReason = "";
  if (ALLOW_LIST.length > 0) {
    allowed = ALLOW_LIST.includes(orgId);
    guardReason = allowed
      ? `org ${orgId} is in E2E_ALLOWED_ORG_IDS`
      : `org ${orgId} is NOT in E2E_ALLOWED_ORG_IDS allow-list`;
  } else {
    const sandboxSlug = typeof org.slug === "string" && org.slug.toLowerCase().startsWith("e2e-");
    const notVerified = org.kyc_status !== "verified";
    allowed = sandboxSlug && notVerified;
    guardReason = allowed
      ? `no allow-list set; org slug='${org.slug}' starts with e2e- and kyc_status='${org.kyc_status}'`
      : `no allow-list set; org slug='${org.slug}' kyc_status='${org.kyc_status}' — refusing to run destructive tests against a real org. Set E2E_ALLOWED_ORG_IDS or switch active org to a sandbox (slug starting with 'e2e-' and kyc_status != 'verified').`;
  }
  if (!allowed) {
    return json({ error: "destructive tests blocked by safeguard", reason: guardReason, org: { id: org.id, slug: org.slug, kyc_status: org.kyc_status } }, 403);
  }

  // Safeguard #5 — baseline counts
  const baseline = {
    transactions: await countRows(svc, "transactions", orgId),
    matches: await countRows(svc, "matches", orgId),
    rules: await countRows(svc, "rules", orgId),
    upload_versions: await countRows(svc, "upload_versions", orgId),
    exceptions_v2: await countRows(svc, "exceptions_v2", orgId),
  };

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

  // Safeguard helper — verify a record carries our namespace before recording its id
  const assertNamespaced = async (table: string, id: string, predicate: (row: any) => boolean): Promise<boolean> => {
    if (!UUID_RE.test(id)) return false;
    const { data } = await svc.from(table).select("*").eq("id", id).eq("organization_id", orgId).maybeSingle();
    return !!data && predicate(data);
  };

  steps.push({
    name: "Safeguard preflight",
    status: "pass",
    durationMs: 0,
    message: guardReason,
    data: { namespace: NS, baseline, allowListUsed: ALLOW_LIST.length > 0 },
  });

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
    const id = r.body?.rule?.id ?? null;
    const verified = id ? await assertNamespaced("rules", id, (row) => typeof row.name === "string" && row.name.startsWith(`${NS}-`)) : false;
    if (verified) ruleId = id;
    return { ok: r.status === 200 && verified, message: !verified ? `created rule failed namespace check (id=${id})` : undefined, data: { ruleId: id } };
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
    const id = r.body?.upload_version_id ?? null;
    const verified = id ? await assertNamespaced("upload_versions", id, (row) => row.source_file === NS) : false;
    if (verified) uvAId = id;
    return { ok: r.status === 200 && verified && (r.body?.inserted ?? 0) >= 4, message: !verified ? `upload_version ${id} failed namespace check` : `inserted=${r.body?.inserted}, invalid=${r.body?.invalid}`, data: r.body };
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
    const id = r.body?.upload_version_id ?? null;
    const verified = id ? await assertNamespaced("upload_versions", id, (row) => row.source_file === NS) : false;
    if (verified) uvBId = id;
    return { ok: r.status === 200 && verified && (r.body?.inserted ?? 0) >= 4, message: !verified ? `upload_version ${id} failed namespace check` : `inserted=${r.body?.inserted}`, data: r.body };
  });

  // 6. Reconcile
  await run("Reconcile run", async () => {
    const r = await callFn("reconcile-run", token, { body: {} });
    const matches = r.body?.matches ?? r.body?.matches_created ?? 0;
    return { ok: r.status === 200 && matches >= 1, message: r.status !== 200 ? JSON.stringify(r.body) : `matches=${matches}`, data: r.body };
  });

  // 7. Find a match in our namespace (only matches whose transaction_ids overlap our namespaced txns)
  await run("Locate namespaced match", async () => {
    if (!uvAId) return { ok: false, message: "no upload version" };
    const { data: txns } = await svc.from("transactions").select("id").eq("organization_id", orgId).eq("upload_version_id", uvAId);
    const ids = (txns ?? []).map((t: { id: string }) => t.id);
    if (!ids.length) return { ok: false, message: "no A txns" };
    const { data: matches } = await svc
      .from("matches").select("id,transaction_ids,status,confidence_score")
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

  // 11. Cleanup — Safeguard #6: every delete is scoped by org AND namespace ids.
  await run("Cleanup namespace", async () => {
    const uvIds = [uvAId, uvBId].filter((x): x is string => !!x && UUID_RE.test(x));
    let deletedTxns = 0, deletedMatches = 0, skippedNonNs = 0;

    if (uvIds.length) {
      // Re-verify upload versions still belong to org + namespace before any delete
      const { data: uvCheck } = await svc
        .from("upload_versions")
        .select("id, organization_id, source_file")
        .in("id", uvIds);
      const safeUvIds = (uvCheck ?? [])
        .filter((u: any) => u.organization_id === orgId && u.source_file === NS)
        .map((u: any) => u.id as string);
      if (safeUvIds.length !== uvIds.length) {
        skippedNonNs += uvIds.length - safeUvIds.length;
      }

      if (safeUvIds.length) {
        const { data: txns } = await svc
          .from("transactions")
          .select("id")
          .eq("organization_id", orgId)
          .in("upload_version_id", safeUvIds);
        const txIds = (txns ?? []).map((t: { id: string }) => t.id);

        if (txIds.length) {
          await svc.from("exceptions_v2").delete().eq("organization_id", orgId).in("transaction_id", txIds);

          const { data: matches } = await svc
            .from("matches").select("id")
            .eq("organization_id", orgId)
            .overlaps("transaction_ids", txIds);
          const mIds = (matches ?? []).map((m: { id: string }) => m.id as string);
          if (mIds.length) {
            await svc.from("match_actions").delete().eq("organization_id", orgId).in("match_id", mIds);
            await svc.from("match_logs").delete().eq("organization_id", orgId).in("match_id", mIds);
            await svc.from("matches").delete().eq("organization_id", orgId).in("id", mIds);
            deletedMatches = mIds.length;
          }
          await svc.from("transactions").delete().eq("organization_id", orgId).in("id", txIds);
          deletedTxns = txIds.length;
        }
        await svc.from("upload_versions").delete().eq("organization_id", orgId).in("id", safeUvIds);
      }
    }

    if (ruleId && UUID_RE.test(ruleId)) {
      const { data: ruleCheck } = await svc
        .from("rules").select("id, organization_id, name")
        .eq("id", ruleId).maybeSingle();
      if (ruleCheck && ruleCheck.organization_id === orgId && typeof ruleCheck.name === "string" && ruleCheck.name.startsWith(`${NS}-`)) {
        await svc.from("rule_telemetry").delete().eq("organization_id", orgId).eq("rule_id", ruleId);
        await svc.from("rule_logs").delete().eq("organization_id", orgId).eq("rule_id", ruleId);
        await svc.from("rules").delete().eq("organization_id", orgId).eq("id", ruleId);
      } else {
        skippedNonNs += 1;
      }
    }
    return { ok: skippedNonNs === 0, message: `deletedTxns=${deletedTxns} deletedMatches=${deletedMatches} skippedNonNamespaced=${skippedNonNs}`, data: { deletedTxns, deletedMatches, skippedNonNs } };
  });

  // Safeguard #7 — post-cleanup drift check
  const after = {
    transactions: await countRows(svc, "transactions", orgId),
    matches: await countRows(svc, "matches", orgId),
    rules: await countRows(svc, "rules", orgId),
    upload_versions: await countRows(svc, "upload_versions", orgId),
    exceptions_v2: await countRows(svc, "exceptions_v2", orgId),
  };
  const drift: Record<string, number> = {};
  for (const k of Object.keys(baseline) as Array<keyof typeof baseline>) {
    const d = (after as any)[k] - (baseline as any)[k];
    if (d !== 0) drift[k] = d;
  }
  steps.push({
    name: "Post-cleanup drift check",
    status: Object.keys(drift).length === 0 ? "pass" : "fail",
    durationMs: 0,
    message: Object.keys(drift).length === 0 ? "no drift vs baseline" : `drift detected: ${JSON.stringify(drift)}`,
    data: { baseline, after, drift },
  });

  const summary = {
    namespace: NS,
    total: steps.length,
    passed: steps.filter((s) => s.status === "pass").length,
    failed: steps.filter((s) => s.status === "fail").length,
    durationMs: steps.reduce((a, s) => a + s.durationMs, 0),
  };
  return json({ summary, steps, orgId, org: { slug: org.slug, kyc_status: org.kyc_status }, allowListUsed: ALLOW_LIST.length > 0 });
});
