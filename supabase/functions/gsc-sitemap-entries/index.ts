// Drilldown: parses a sitemap.xml and returns its top URL entries with
// per-URL indexed status from the Search Console URL Inspection API.
import { corsHeaders, getUserClient, json } from "../_shared/recon.ts";

const GATEWAY = "https://connector-gateway.lovable.dev/google_search_console";
const MAX_INSPECT = 25;

interface EntryRow {
  url: string;
  lastmod: string | null;
  priority: number | null;
  changefreq: string | null;
  indexStatus: string | null;
  coverageState: string | null;
  lastCrawlTime: string | null;
  inspectError: string | null;
}

function parseEntries(xml: string): { url: string; lastmod: string | null; priority: number | null; changefreq: string | null }[] {
  const urls: { url: string; lastmod: string | null; priority: number | null; changefreq: string | null }[] = [];
  const blockRe = /<url\b[^>]*>([\s\S]*?)<\/url>/gi;
  let m: RegExpExecArray | null;
  while ((m = blockRe.exec(xml)) !== null) {
    const block = m[1];
    const loc = block.match(/<loc>\s*([\s\S]*?)\s*<\/loc>/i)?.[1]?.trim();
    if (!loc) continue;
    const lastmod = block.match(/<lastmod>\s*([\s\S]*?)\s*<\/lastmod>/i)?.[1]?.trim() ?? null;
    const priorityRaw = block.match(/<priority>\s*([\s\S]*?)\s*<\/priority>/i)?.[1]?.trim();
    const priority = priorityRaw !== undefined ? Number(priorityRaw) : null;
    const changefreq = block.match(/<changefreq>\s*([\s\S]*?)\s*<\/changefreq>/i)?.[1]?.trim() ?? null;
    urls.push({ url: loc, lastmod, priority: Number.isFinite(priority as number) ? (priority as number) : null, changefreq });
  }
  return urls;
}

function rank(a: { priority: number | null; lastmod: string | null }, b: { priority: number | null; lastmod: string | null }) {
  const pa = a.priority ?? 0.5;
  const pb = b.priority ?? 0.5;
  if (pb !== pa) return pb - pa;
  const ta = a.lastmod ? Date.parse(a.lastmod) : 0;
  const tb = b.lastmod ? Date.parse(b.lastmod) : 0;
  return tb - ta;
}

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

  let siteUrl = "";
  let sitemapUrl = "";
  let limit = MAX_INSPECT;
  let offset = 0;
  let inspect = true;
  try {
    const body = await req.json();
    siteUrl = String(body.siteUrl ?? "");
    sitemapUrl = String(body.sitemapUrl ?? "");
    if (typeof body.limit === "number") limit = Math.min(Math.max(1, body.limit), 50);
    if (typeof body.offset === "number") offset = Math.max(0, body.offset);
    if (body.inspect === false) inspect = false;
  } catch { /* ignore */ }
  if (!siteUrl || !sitemapUrl) return json({ error: "siteUrl and sitemapUrl are required" }, 400);

  // Fetch sitemap.xml
  const r = await fetch(sitemapUrl, { headers: { "User-Agent": "ReconIQ-SEO-Report" } });
  if (!r.ok) return json({ error: `Sitemap fetch failed (${r.status})` }, 502);
  const xml = await r.text();
  const all = parseEntries(xml);
  const discovered = all.length;
  const ranked = [...all].sort(rank);
  const page = ranked.slice(offset, offset + limit);
  const top = page;

  const headers = {
    "Authorization": `Bearer ${lovableKey}`,
    "X-Connection-Api-Key": gscKey,
    "Content-Type": "application/json",
  };

  const entries: EntryRow[] = [];
  for (const e of top) {
    if (!inspect) {
      entries.push({
        url: e.url, lastmod: e.lastmod, priority: e.priority, changefreq: e.changefreq,
        indexStatus: null, coverageState: null, lastCrawlTime: null, inspectError: null,
      });
      continue;
    }
    try {
      const ir = await fetch(`${GATEWAY}/v1/urlInspection/index:inspect`, {
        method: "POST",
        headers,
        body: JSON.stringify({ inspectionUrl: e.url, siteUrl }),
      });
      if (!ir.ok) {
        entries.push({
          url: e.url, lastmod: e.lastmod, priority: e.priority, changefreq: e.changefreq,
          indexStatus: null, coverageState: null, lastCrawlTime: null,
          inspectError: `HTTP ${ir.status}`,
        });
        continue;
      }
      const j = await ir.json().catch(() => ({}));
      const idx = j?.inspectionResult?.indexStatusResult ?? {};
      entries.push({
        url: e.url,
        lastmod: e.lastmod,
        priority: e.priority,
        changefreq: e.changefreq,
        indexStatus: idx.verdict ?? null,
        coverageState: idx.coverageState ?? null,
        lastCrawlTime: idx.lastCrawlTime ?? null,
        inspectError: null,
      });
    } catch (err) {
      entries.push({
        url: e.url, lastmod: e.lastmod, priority: e.priority, changefreq: e.changefreq,
        indexStatus: null, coverageState: null, lastCrawlTime: null,
        inspectError: err instanceof Error ? err.message : "inspect failed",
      });
    }
  }

  const indexedCount = entries.filter((e) => e.indexStatus === "PASS").length;
  return json({
    generatedAt: new Date().toISOString(),
    siteUrl,
    sitemapUrl,
    discovered,
    offset,
    limit,
    hasMore: offset + entries.length < discovered,
    nextOffset: offset + entries.length,
    inspectedCount: entries.length,
    indexedCount,
    entries,
  });
});
