import { corsHeaders, getUserClient, json } from "../_shared/recon.ts";

interface Body { match_id: string; action: "approve" | "reject" | "comment"; comment?: string; }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const ctx = await getUserClient(req);
  if (ctx instanceof Response) return ctx;
  const { supabase, userId, orgId } = ctx;

  let body: Body;
  try { body = await req.json(); } catch { return json({ error: "invalid json" }, 400); }
  if (!body.match_id || !body.action) return json({ error: "match_id and action required" }, 400);

  const { data: match, error: mErr } = await supabase.from("matches")
    .select("id,rule_id,status").eq("id", body.match_id).eq("organization_id", orgId).single();
  if (mErr || !match) return json({ error: "match not found" }, 404);

  if (body.action === "approve" || body.action === "reject") {
    await supabase.from("matches")
      .update({ status: body.action === "approve" ? "accepted" : "rejected" })
      .eq("id", body.match_id).eq("organization_id", orgId);

    if (match.rule_id) {
      const field = body.action === "approve" ? "accepts" : "rejects";
      const { data: tel } = await supabase.from("rule_telemetry")
        .select(`id,${field}`).eq("organization_id", orgId).eq("rule_id", match.rule_id).maybeSingle();
      if (tel) {
        await supabase.from("rule_telemetry").update({ [field]: ((tel as Record<string, number>)[field] ?? 0) + 1 }).eq("id", tel.id);
      } else {
        await supabase.from("rule_telemetry").insert({
          organization_id: orgId, rule_id: match.rule_id, [field]: 1,
        });
      }
    }
  }

  await supabase.from("match_actions").insert({
    organization_id: orgId, match_id: body.match_id, actor: userId, action: body.action, comment: body.comment,
  });
  await supabase.from("audit_events").insert({
    organization_id: orgId, actor: userId, action: `match_${body.action}`, target: body.match_id,
    details: { comment: body.comment ?? null },
  });

  return json({ ok: true });
});
