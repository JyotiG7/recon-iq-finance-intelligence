import { corsHeaders, dedupeHash, getUserClient, json, normalizeAmount, normalizeDate, normalizeReference } from "../_shared/recon.ts";

interface Body {
  side: "A" | "B";
  source_file: string;
  sheet_name?: string;
  mapping?: Record<string, string>;
  rows: Record<string, unknown>[];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const ctx = await getUserClient(req);
  if (ctx instanceof Response) return ctx;
  const { supabase, userId, orgId } = ctx;

  let body: Body;
  try { body = await req.json(); } catch { return json({ error: "invalid json" }, 400); }
  if (!body || (body.side !== "A" && body.side !== "B")) return json({ error: "side required" }, 400);
  if (!Array.isArray(body.rows)) return json({ error: "rows required" }, 400);
  if (!body.source_file) return json({ error: "source_file required" }, 400);

  const m = body.mapping ?? {};
  const col = (r: Record<string, unknown>, k: string) => (m[k] ? r[m[k]] : r[k]);

  const { data: uv, error: uvErr } = await supabase
    .from("upload_versions")
    .insert({
      organization_id: orgId,
      side: body.side,
      source_file: body.source_file,
      sheet_name: body.sheet_name,
      row_count: body.rows.length,
      mapping: m,
      uploaded_by: userId,
    })
    .select("id")
    .single();
  if (uvErr) return json({ error: uvErr.message }, 400);

  const invalid: { rowIndex: number; reason: string }[] = [];
  const prepared: Record<string, unknown>[] = [];

  for (let i = 0; i < body.rows.length; i++) {
    const r = body.rows[i];
    const reference = String(col(r, "reference") ?? "");
    const amount = normalizeAmount(col(r, "amount"));
    const txn_date = normalizeDate(col(r, "date"));
    const entity = String(col(r, "entity") ?? "") || null;
    const currency = String(col(r, "currency") ?? "") || null;
    const party = String(col(r, "party") ?? "") || null;
    const description = String(col(r, "description") ?? "") || null;

    if (!reference) { invalid.push({ rowIndex: i, reason: "missing reference" }); continue; }
    if (amount == null) { invalid.push({ rowIndex: i, reason: "invalid amount" }); continue; }
    if (!txn_date) { invalid.push({ rowIndex: i, reason: "invalid date" }); continue; }

    const normalized_ref = normalizeReference(reference);
    const hash = await dedupeHash([body.side, normalized_ref, amount, txn_date, entity ?? ""]);

    prepared.push({
      organization_id: orgId,
      upload_version_id: uv.id,
      side: body.side,
      raw_data: r,
      normalized_data: { reference, normalized_ref, amount, txn_date, entity, currency, party, description },
      reference,
      normalized_ref,
      amount,
      txn_date,
      entity,
      currency,
      party,
      description,
      dedupe_hash: hash,
    });
  }

  let inserted = 0;
  let duplicates = 0;
  const chunkSize = 500;
  for (let i = 0; i < prepared.length; i += chunkSize) {
    const chunk = prepared.slice(i, i + chunkSize);
    const { data, error } = await supabase
      .from("transactions")
      .upsert(chunk, { onConflict: "organization_id,dedupe_hash", ignoreDuplicates: true })
      .select("id");
    if (error) return json({ error: error.message, inserted, duplicates }, 400);
    inserted += data?.length ?? 0;
    duplicates += chunk.length - (data?.length ?? 0);
  }

  await supabase.from("audit_events").insert({
    organization_id: orgId,
    actor: userId,
    action: "ingest_transactions",
    target: uv.id,
    details: { side: body.side, source_file: body.source_file, inserted, duplicates, invalid: invalid.length },
  });

  return json({ upload_version_id: uv.id, total: body.rows.length, inserted, duplicates, invalid });
});
