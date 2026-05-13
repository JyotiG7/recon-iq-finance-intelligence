import { corsHeaders, getUserClient, json } from "../_shared/recon.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") return json({ error: "method not allowed" }, 405);

  const ctx = await getUserClient(req);
  if (ctx instanceof Response) return ctx;
  const { supabase, orgId } = ctx;

  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) return json({ error: "id required" }, 400);

  const { data: match, error: mErr } = await supabase.from("matches")
    .select("*").eq("id", id).eq("organization_id", orgId).single();
  if (mErr || !match) return json({ error: "not found" }, 404);

  const { data: log } = await supabase.from("match_logs")
    .select("*").eq("match_id", id).eq("organization_id", orgId).maybeSingle();

  const { data: rule } = match.rule_id
    ? await supabase.from("rules").select("id,name,type,conditions,scope,priority,version").eq("id", match.rule_id).maybeSingle()
    : { data: null };

  const { data: txns } = await supabase.from("transactions")
    .select("id,side,reference,normalized_ref,amount,txn_date,entity,party")
    .in("id", match.transaction_ids);

  const { data: actions } = await supabase.from("match_actions")
    .select("actor,action,comment,created_at").eq("match_id", id).order("created_at", { ascending: true });

  return json({
    match,
    rule,
    transactions: txns,
    signals: log?.signals ?? null,
    explanation: log?.explanation ?? null,
    actions: actions ?? [],
  });
});
