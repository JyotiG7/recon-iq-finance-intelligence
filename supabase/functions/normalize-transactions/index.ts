import { corsHeaders, dedupeHash, getUserClient, json, normalizeAmount, normalizeDate, normalizeReference } from "../_shared/recon.ts";

interface Body { upload_version_id?: string; }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const ctx = await getUserClient(req);
  if (ctx instanceof Response) return ctx;
  const { supabase, orgId } = ctx;

  let body: Body = {};
  try { body = await req.json(); } catch { /* optional */ }

  let q = supabase.from("transactions").select("id,side,raw_data,reference,amount,txn_date,entity").eq("organization_id", orgId);
  if (body.upload_version_id) q = q.eq("upload_version_id", body.upload_version_id);
  const { data: rows, error } = await q.limit(5000);
  if (error) return json({ error: error.message }, 400);

  let updated = 0;
  for (const r of rows ?? []) {
    const normalized_ref = normalizeReference(r.reference ?? "");
    const amount = typeof r.amount === "number" ? r.amount : normalizeAmount(r.amount);
    const txn_date = r.txn_date ?? normalizeDate((r.raw_data as Record<string, unknown>)?.date);
    const hash = await dedupeHash([r.side, normalized_ref, amount, txn_date, r.entity ?? ""]);
    const { error: uErr } = await supabase.from("transactions").update({
      normalized_ref, amount, txn_date, dedupe_hash: hash,
      normalized_data: { ...(r.raw_data as object ?? {}), normalized_ref, amount, txn_date },
    }).eq("id", r.id);
    if (!uErr) updated++;
  }
  return json({ updated, total: rows?.length ?? 0 });
});
