// Proxy Google Search Console Search Analytics through the Lovable connector gateway.
// Super-admin only. Body: { siteUrl, startDate, endDate, dimensions?, rowLimit? }
import { corsHeaders, getUserClient, json } from "../_shared/recon.ts";

const GATEWAY = "https://connector-gateway.lovable.dev/google_search_console";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const ctx = await getUserClient(req);
  if (ctx instanceof Response) return ctx;
  const { supabase, userId } = ctx;

  const { data: isAdmin } = await supabase.rpc("is_super_admin", { _uid: userId });
  if (!isAdmin) return json({ error: "forbidden" }, 403);

  const lovableKey = Deno.env.get("LOVABLE_API_KEY");
  const gscKey = Deno.env.get("GOOGLE_SEARCH_CONSOLE_API_KEY");
  if (!lovableKey || !gscKey) return json({ error: "GSC connector not configured" }, 500);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "invalid json" }, 400); }

  const siteUrl = String(body.siteUrl ?? "");
  const startDate = String(body.startDate ?? "");
  const endDate = String(body.endDate ?? "");
  if (!siteUrl || !startDate || !endDate) return json({ error: "siteUrl, startDate, endDate required" }, 400);

  const dimensions = Array.isArray(body.dimensions) ? body.dimensions : [];
  const rowLimit = Math.min(Number(body.rowLimit ?? 25), 1000);

  const path = `/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;
  const res = await fetch(`${GATEWAY}${path}`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": gscKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ startDate, endDate, dimensions, rowLimit }),
  });

  const text = await res.text();
  if (!res.ok) return json({ error: "gsc error", status: res.status, body: text }, res.status);
  return new Response(text, { headers: { ...corsHeaders, "Content-Type": "application/json" } });
});
