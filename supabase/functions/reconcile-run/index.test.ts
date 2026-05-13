import "https://deno.land/std@0.224.0/dotenv/load.ts";
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { callFn, cleanup, haveCreds, NS, sampleRows, signIn } from "../_shared/test-helpers.ts";

const SOURCE = `${NS}-pipeline.csv`;

Deno.test({
  name: "ReconIQ full pipeline: ingest → reconcile → explain → approve → dashboard",
  ignore: !haveCreds(),
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const { supabase, token, orgId } = await signIn();
    try {
      const { sideA, sideB } = sampleRows(NS);

      // 1. ingest A
      const ingA = await callFn("ingest-transactions", token, {
        body: { side: "A", source_file: SOURCE, rows: sideA },
      });
      assertEquals(ingA.status, 200, JSON.stringify(ingA.body));
      assertEquals(ingA.body.inserted, 4); // 5 - 1 invalid
      assertEquals(ingA.body.invalid.length, 1);

      // 1b. dedupe on second call
      const ingDup = await callFn("ingest-transactions", token, {
        body: { side: "A", source_file: SOURCE, rows: sideA },
      });
      assertEquals(ingDup.body.duplicates, 4);

      // 2. ingest B
      const ingB = await callFn("ingest-transactions", token, {
        body: { side: "B", source_file: SOURCE, rows: sideB },
      });
      assertEquals(ingB.body.inserted, 4);

      // 3. create rule
      const ruleRes = await callFn("rules-crud", token, {
        body: {
          op: "create",
          rule: {
            name: `${SOURCE}-rule-exact`,
            type: "transformation_match",
            conditions: { amount_tolerance: 1.0, date_window: 5, min_score: 50 },
            priority: 200,
            scope: { kind: "global" },
            active: true,
          },
        },
      });
      assertEquals(ruleRes.status, 200, JSON.stringify(ruleRes.body));
      const ruleId = ruleRes.body.rule.id;

      // 3b. list shows it
      const list = await callFn("rules-crud", token, { body: { op: "list" } });
      assert(list.body.rules.some((r: any) => r.id === ruleId));

      // 4. reconcile
      const recon = await callFn("reconcile-run", token, { body: {} });
      assertEquals(recon.status, 200, JSON.stringify(recon.body));
      assert(recon.body.matches >= 3, `expected >=3 matches, got ${recon.body.matches}`);

      // 5. explain first match
      const { data: matches } = await supabase.from("matches")
        .select("id").eq("organization_id", orgId).eq("rule_id", ruleId).limit(1);
      assert(matches && matches.length > 0, "no matches in DB");
      const matchId = matches[0].id;

      const explain = await callFn("matches-explain", token, { method: "GET", query: { id: matchId } });
      assertEquals(explain.status, 200);
      assert(explain.body.signals?.scores?.reference != null, "missing reference signal");
      assert(explain.body.signals?.weights != null, "missing weights");
      assert(typeof explain.body.explanation === "string");

      // 6. approve
      const approve = await callFn("match-actions", token, {
        body: { match_id: matchId, action: "approve", comment: "looks good" },
      });
      assertEquals(approve.status, 200);

      const { data: m2 } = await supabase.from("matches").select("status").eq("id", matchId).single();
      assertEquals(m2!.status, "accepted");

      const { data: tel } = await supabase.from("rule_telemetry")
        .select("uses,accepts").eq("rule_id", ruleId).single();
      assert(tel!.uses >= 1, `telemetry uses=${tel!.uses}`);
      assert(tel!.accepts >= 1, `telemetry accepts=${tel!.accepts}`);

      // 7. dashboard
      const dash = await callFn("dashboard", token, { body: {} });
      assertEquals(dash.status, 200, JSON.stringify(dash.body));
      assert(dash.body.transactions.total >= 8);
      assert(dash.body.matches.by_status.accepted >= 1);
      assert(Array.isArray(dash.body.rule_health));
      assert(dash.body.rule_health.some((r: any) => r.rule_id === ruleId && r.uses >= 1));

      // unauth check
      const noauth = await callFn("matches-explain", null, { method: "GET", query: { id: matchId } });
      assertEquals(noauth.status, 401);
    } finally {
      await cleanup(supabase, orgId, SOURCE);
    }
  },
});

Deno.test({
  name: "rules-crud full lifecycle",
  ignore: !haveCreds(),
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const { supabase, token, orgId } = await signIn();
    const name = `${NS}-crud-rule`;
    try {
      const created = await callFn("rules-crud", token, {
        body: { op: "create", rule: { name, type: "exact_match", priority: 50 } },
      });
      const id = created.body.rule.id;
      assertEquals(created.body.rule.version, 1);

      const toggled = await callFn("rules-crud", token, { body: { op: "toggle", id, active: false } });
      assertEquals(toggled.body.rule.active, false);

      const updated = await callFn("rules-crud", token, {
        body: { op: "update", rule: { id, name, type: "exact_match", priority: 75, active: true } },
      });
      assertEquals(updated.body.rule.version, 2);
      assertEquals(updated.body.rule.priority, 75);

      const { data: logs } = await supabase.from("rule_logs").select("id").eq("rule_id", id);
      assert((logs?.length ?? 0) >= 3, `expected >=3 logs, got ${logs?.length}`);

      const del = await callFn("rules-crud", token, { body: { op: "delete", id } });
      assertEquals(del.status, 200);
    } finally {
      await supabase.from("rules").delete().eq("organization_id", orgId).like("name", `${NS}-%`);
    }
  },
});

Deno.test({
  name: "ingest-transactions input validation",
  ignore: !haveCreds(),
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const { token } = await signIn();
    const r1 = await callFn("ingest-transactions", token, { body: { side: "X", source_file: "x", rows: [] } });
    assertEquals(r1.status, 400);
    const r2 = await callFn("ingest-transactions", null, { body: { side: "A", source_file: "x", rows: [] } });
    assertEquals(r2.status, 401);
  },
});
