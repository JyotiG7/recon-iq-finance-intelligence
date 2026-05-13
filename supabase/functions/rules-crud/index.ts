import { corsHeaders, getUserClient, json } from "../_shared/recon.ts";

type Op = "list" | "create" | "update" | "delete" | "toggle";
interface Body {
  op: Op;
  rule?: {
    id?: string;
    name: string;
    type: "exact_match" | "transformation_match" | "tolerance_match" | "aggregation_match";
    conditions?: Record<string, unknown>;
    priority?: number;
    scope?: { kind: "global" | "vendor" | "account"; value?: string };
    active?: boolean;
  };
  id?: string;
  active?: boolean;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const ctx = await getUserClient(req);
  if (ctx instanceof Response) return ctx;
  const { supabase, userId, orgId } = ctx;

  let body: Body;
  try { body = await req.json(); } catch { return json({ error: "invalid json" }, 400); }

  const log = (rule_id: string | null, changes: Record<string, unknown>) =>
    supabase.from("rule_logs").insert({ organization_id: orgId, rule_id, changes, actor: userId });

  switch (body.op) {
    case "list": {
      const { data, error } = await supabase
        .from("rules")
        .select("*")
        .eq("organization_id", orgId)
        .order("priority", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) return json({ error: error.message }, 400);
      return json({ rules: data });
    }
    case "create": {
      if (!body.rule) return json({ error: "rule required" }, 400);
      const r = body.rule;
      const { data, error } = await supabase.from("rules").insert({
        organization_id: orgId,
        name: r.name,
        type: r.type,
        conditions: r.conditions ?? {},
        priority: r.priority ?? 100,
        scope: r.scope ?? { kind: "global" },
        active: r.active ?? true,
        created_by: userId,
      }).select("*").single();
      if (error) return json({ error: error.message }, 400);
      await log(data.id, { op: "create", rule: data });
      return json({ rule: data });
    }
    case "update": {
      if (!body.rule?.id) return json({ error: "rule.id required" }, 400);
      const r = body.rule;
      const { data: existing } = await supabase.from("rules").select("version").eq("id", r.id!).single();
      const { data, error } = await supabase.from("rules").update({
        name: r.name,
        type: r.type,
        conditions: r.conditions ?? {},
        priority: r.priority ?? 100,
        scope: r.scope ?? { kind: "global" },
        active: r.active ?? true,
        version: (existing?.version ?? 1) + 1,
      }).eq("id", r.id!).eq("organization_id", orgId).select("*").single();
      if (error) return json({ error: error.message }, 400);
      await log(data.id, { op: "update", rule: data });
      return json({ rule: data });
    }
    case "toggle": {
      if (!body.id) return json({ error: "id required" }, 400);
      const { data, error } = await supabase.from("rules")
        .update({ active: !!body.active })
        .eq("id", body.id).eq("organization_id", orgId).select("*").single();
      if (error) return json({ error: error.message }, 400);
      await log(data.id, { op: "toggle", active: body.active });
      return json({ rule: data });
    }
    case "delete": {
      if (!body.id) return json({ error: "id required" }, 400);
      const { error } = await supabase.from("rules").delete().eq("id", body.id).eq("organization_id", orgId);
      if (error) return json({ error: error.message }, 400);
      await log(body.id, { op: "delete" });
      return json({ ok: true });
    }
    default:
      return json({ error: "unknown op" }, 400);
  }
});
