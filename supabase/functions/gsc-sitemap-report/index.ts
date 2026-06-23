// Returns sitemap coverage for both verified GSC properties.
// Calls /webmasters/v3/sites/{siteUrl}/sitemaps for each domain.
import { corsHeaders, getUserClient, json } from "../_shared/recon.ts";

const GATEWAY = "https://connector-gateway.lovable.dev/google_search_console";

interface SitemapContent { type?: string; submitted?: string; indexed?: string; }
interface SitemapEntry {
  path: string;
  lastSubmitted?: string;
  lastDownloaded?: string;
  isPending?: boolean;
  isSitemapsIndex?: boolean;
  type?: string;
  warnings?: string;
  errors?: string;
  contents?: SitemapContent[];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST" && req.method !== "GET") return json({ error: "method not allowed" }, 405);

  const ctx = await getUserClient(req);
  if (ctx instanceof Response) return ctx;
  const { supabase, userId } = ctx;

  const { data: isAdmin } = await supabase.rpc("is_super_admin", { _uid: userId });
  if (!isAdmin) return json({ error: "forbidden" }, 403);

  const lovableKey = Deno.env.get("LOVABLE_API_KEY");
  const gscKey = Deno.env.get("GOOGLE_SEARCH_CONSOLE_API_KEY");
  if (!lovableKey || !gscKey) return json({ error: "GSC connector not configured" }, 500);

  let siteUrls: string[] = [];
  if (req.method === "POST") {
    try {
      const body = await req.json();
      if (Array.isArray(body.siteUrls)) siteUrls = body.siteUrls.map(String);
    } catch { /* ignore */ }
  }
  if (siteUrls.length === 0) {
    siteUrls = ["https://reconiq.ficxit.com/", "https://reconiq.lovable.app/"];
  }

  const headers = {
    "Authorization": `Bearer ${lovableKey}`,
    "X-Connection-Api-Key": gscKey,
  };

  async function listSitemaps(site: string): Promise<SitemapEntry[]> {
    const res = await fetch(
      `${GATEWAY}/webmasters/v3/sites/${encodeURIComponent(site)}/sitemaps`,
      { headers },
    );
    if (!res.ok) return [];
    const data = await res.json().catch(() => ({}));
    return Array.isArray(data?.sitemap) ? data.sitemap : [];
  }

  async function fetchDiscovered(sitemapUrl: string): Promise<number | null> {
    try {
      const r = await fetch(sitemapUrl, { headers: { "User-Agent": "ReconIQ-SEO-Report" } });
      if (!r.ok) return null;
      const xml = await r.text();
      const locMatches = xml.match(/<loc>/gi);
      return locMatches ? locMatches.length : 0;
    } catch { return null; }
  }

  const report = await Promise.all(siteUrls.map(async (site) => {
    const sitemaps = await listSitemaps(site);
    const enriched = await Promise.all(sitemaps.map(async (sm) => {
      const submitted = (sm.contents ?? []).reduce((a, c) => a + Number(c.submitted ?? 0), 0);
      const indexed = (sm.contents ?? []).reduce((a, c) => a + Number(c.indexed ?? 0), 0);
      const discovered = await fetchDiscovered(sm.path);
      return {
        path: sm.path,
        lastSubmitted: sm.lastSubmitted ?? null,
        lastDownloaded: sm.lastDownloaded ?? null,
        isPending: !!sm.isPending,
        isSitemapsIndex: !!sm.isSitemapsIndex,
        type: sm.type ?? null,
        warnings: Number(sm.warnings ?? 0),
        errors: Number(sm.errors ?? 0),
        submitted,
        indexed,
        coverage: submitted > 0 ? indexed / submitted : null,
        discoveredUrls: discovered,
      };
    }));
    const totals = enriched.reduce(
      (a, s) => ({
        sitemaps: a.sitemaps + 1,
        submitted: a.submitted + s.submitted,
        indexed: a.indexed + s.indexed,
        discovered: a.discovered + (s.discoveredUrls ?? 0),
        errors: a.errors + s.errors,
        warnings: a.warnings + s.warnings,
      }),
      { sitemaps: 0, submitted: 0, indexed: 0, discovered: 0, errors: 0, warnings: 0 },
    );
    return {
      siteUrl: site,
      totals: {
        ...totals,
        coverage: totals.submitted > 0 ? totals.indexed / totals.submitted : null,
      },
      sitemaps: enriched,
    };
  }));

  return json({ generatedAt: new Date().toISOString(), report });
});
