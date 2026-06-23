import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { MousePointerClick, Eye, Percent, TrendingUp, RefreshCw, Search, Map as MapIcon, AlertTriangle, CheckCircle2, ExternalLink, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/app/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const SITES = [
  { label: "reconiq.ficxit.com", value: "https://reconiq.ficxit.com/" },
  { label: "reconiq.lovable.app", value: "https://reconiq.lovable.app/" },
];

const RANGES = [
  { label: "Last 7 days", days: 7 },
  { label: "Last 28 days", days: 28 },
  { label: "Last 90 days", days: 90 },
];

interface GscRow { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number; }
interface GscResponse { rows?: GscRow[]; }

interface SitemapDetail {
  path: string;
  lastSubmitted: string | null;
  lastDownloaded: string | null;
  isPending: boolean;
  isSitemapsIndex: boolean;
  type: string | null;
  warnings: number;
  errors: number;
  submitted: number;
  indexed: number;
  coverage: number | null;
  discoveredUrls: number | null;
}
interface SitemapSite {
  siteUrl: string;
  totals: { sitemaps: number; submitted: number; indexed: number; discovered: number; errors: number; warnings: number; coverage: number | null };
  sitemaps: SitemapDetail[];
}
interface SitemapReport { generatedAt: string; report: SitemapSite[]; }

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
interface EntriesResponse {
  generatedAt: string;
  siteUrl: string;
  sitemapUrl: string;
  discovered: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  nextOffset: number;
  inspectedCount: number;
  indexedCount: number;
  entries: EntryRow[];
}
interface DrilldownContext { siteUrl: string; sitemap: SitemapDetail; }

function fmtDate(d: Date) { return d.toISOString().slice(0, 10); }
function fmtNum(n: number) { return new Intl.NumberFormat().format(Math.round(n)); }
function fmtPct(n: number) { return `${(n * 100).toFixed(2)}%`; }
function fmtDateTime(s: string | null) { return s ? new Date(s).toLocaleString() : "—"; }

export default function SeoDashboard() {
  const { isSuperAdmin, loading: authLoading } = useAuth();
  const [siteUrl, setSiteUrl] = useState(SITES[0].value);
  const [days, setDays] = useState(28);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totals, setTotals] = useState<GscRow[]>([]);
  const [queries, setQueries] = useState<GscRow[]>([]);
  const [pages, setPages] = useState<GscRow[]>([]);
  const [tab, setTab] = useState<"queries" | "pages" | "sitemap">("queries");
  const [sitemapReport, setSitemapReport] = useState<SitemapReport | null>(null);
  const [sitemapLoading, setSitemapLoading] = useState(false);
  const [sitemapError, setSitemapError] = useState<string | null>(null);
  const [drilldown, setDrilldown] = useState<DrilldownContext | null>(null);
  const [entries, setEntries] = useState<EntriesResponse | null>(null);
  const [entriesLoading, setEntriesLoading] = useState(false);
  const [entriesError, setEntriesError] = useState<string | null>(null);

  const range = useMemo(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    return { startDate: fmtDate(start), endDate: fmtDate(end) };
  }, [days]);

  async function call(dimensions: string[], rowLimit = 25) {
    const { data, error } = await supabase.functions.invoke<GscResponse>("gsc-search-analytics", {
      body: { siteUrl, dimensions, rowLimit, ...range },
    });
    if (error) throw new Error(error.message);
    return data?.rows ?? [];
  }

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [t, q, p] = await Promise.all([
        call([], 1),
        call(["query"], 25),
        call(["page"], 25),
      ]);
      setTotals(t);
      setQueries(q);
      setPages(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load Search Console data");
    } finally {
      setLoading(false);
    }
  }

  async function loadSitemap() {
    setSitemapLoading(true);
    setSitemapError(null);
    try {
      const { data, error } = await supabase.functions.invoke<SitemapReport>("gsc-sitemap-report", {
        body: { siteUrls: SITES.map((s) => s.value) },
      });
      if (error) throw new Error(error.message);
      setSitemapReport(data ?? null);
    } catch (e) {
      setSitemapError(e instanceof Error ? e.message : "Failed to load sitemap report");
    } finally {
      setSitemapLoading(false);
    }
  }

  async function fetchEntriesPage(site: string, sitemapUrl: string, offset: number): Promise<EntriesResponse> {
    const { data, error } = await supabase.functions.invoke<EntriesResponse>("gsc-sitemap-entries", {
      body: { siteUrl: site, sitemapUrl, limit: 25, offset },
    });
    if (error) throw new Error(error.message);
    if (!data) throw new Error("No response");
    return data;
  }

  async function openDrilldown(site: string, sm: SitemapDetail) {
    setDrilldown({ siteUrl: site, sitemap: sm });
    setEntries(null);
    setEntriesError(null);
    setEntriesLoading(true);
    try {
      const data = await fetchEntriesPage(site, sm.path, 0);
      setEntries(data);
    } catch (e) {
      setEntriesError(e instanceof Error ? e.message : "Failed to load sitemap entries");
    } finally {
      setEntriesLoading(false);
    }
  }

  async function loadMoreEntries() {
    if (!drilldown || !entries || !entries.hasMore || entriesLoading) return;
    setEntriesLoading(true);
    setEntriesError(null);
    try {
      const next = await fetchEntriesPage(drilldown.siteUrl, drilldown.sitemap.path, entries.nextOffset);
      setEntries({
        ...next,
        entries: [...entries.entries, ...next.entries],
        inspectedCount: entries.inspectedCount + next.inspectedCount,
        indexedCount: entries.indexedCount + next.indexedCount,
      });
    } catch (e) {
      setEntriesError(e instanceof Error ? e.message : "Failed to load more entries");
    } finally {
      setEntriesLoading(false);
    }
  }

  useEffect(() => {
    if (isSuperAdmin) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuperAdmin, siteUrl, days]);

  useEffect(() => {
    if (isSuperAdmin && tab === "sitemap" && !sitemapReport && !sitemapLoading) loadSitemap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuperAdmin, tab]);

  if (authLoading) return <div className="px-6 py-10 text-sm text-muted-foreground">Loading…</div>;
  if (!isSuperAdmin) return <Navigate to="/workspace" replace />;

  const total = totals[0] ?? { clicks: 0, impressions: 0, ctr: 0, position: 0 };

  return (
    <div className="px-6 py-6 max-w-[1400px] mx-auto">
      <PageHeader
        eyebrow="Platform · SEO"
        title="SEO performance"
        description="Google Search Console clicks, impressions, CTR, and top queries per verified domain."
        actions={
          <div className="flex items-center gap-2">
            <Select value={siteUrl} onValueChange={setSiteUrl}>
              <SelectTrigger className="h-9 w-[220px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {SITES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
              <SelectTrigger className="h-9 w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {RANGES.map((r) => <SelectItem key={r.days} value={String(r.days)}>{r.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button size="sm" variant="outline" className="gap-2" onClick={load} disabled={loading}>
              <RefreshCw className={cn("size-3.5", loading && "animate-spin")} /> Refresh
            </Button>
          </div>
        }
      />

      {error && (
        <div className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 text-destructive px-3 py-2 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        <Kpi icon={MousePointerClick} label="Clicks" value={fmtNum(total.clicks)} loading={loading} tone="text-info" />
        <Kpi icon={Eye} label="Impressions" value={fmtNum(total.impressions)} loading={loading} tone="text-ai" />
        <Kpi icon={Percent} label="Avg CTR" value={fmtPct(total.ctr)} loading={loading} tone="text-success" />
        <Kpi icon={TrendingUp} label="Avg position" value={total.position ? total.position.toFixed(1) : "—"} loading={loading} tone="text-warning" />
      </div>

      <Card className="overflow-hidden">
        <Tabs value={tab} onValueChange={(v) => setTab(v as "queries" | "pages" | "sitemap")}>
          <div className="px-3 pt-3 flex items-center justify-between">
            <TabsList>
              <TabsTrigger value="queries" className="gap-1.5"><Search className="size-3.5" /> Top queries</TabsTrigger>
              <TabsTrigger value="pages">Top pages</TabsTrigger>
              <TabsTrigger value="sitemap" className="gap-1.5"><MapIcon className="size-3.5" /> Sitemap coverage</TabsTrigger>
            </TabsList>
            {tab === "sitemap" && (
              <Button size="sm" variant="ghost" className="gap-2" onClick={loadSitemap} disabled={sitemapLoading}>
                <RefreshCw className={cn("size-3.5", sitemapLoading && "animate-spin")} /> Refresh report
              </Button>
            )}
          </div>

          <TabsContent value="queries" className="m-0">
            <RowsTable rows={queries} keyLabel="Query" loading={loading} />
          </TabsContent>
          <TabsContent value="pages" className="m-0">
            <RowsTable rows={pages} keyLabel="Page" loading={loading} />
          </TabsContent>
          <TabsContent value="sitemap" className="m-0">
            <SitemapReportView report={sitemapReport} loading={sitemapLoading} error={sitemapError} onSelect={openDrilldown} />
          </TabsContent>
        </Tabs>
      </Card>

      <p className="text-xs text-muted-foreground mt-3">
        Data from Google Search Console for {siteUrl}. New properties may take a few days to accumulate impressions.
      </p>

      <SitemapDrilldown
        ctx={drilldown}
        data={entries}
        loading={entriesLoading}
        error={entriesError}
        onClose={() => setDrilldown(null)}
        onLoadMore={loadMoreEntries}
      />
    </div>
  );
}

function SitemapReportView({ report, loading, error, onSelect }: { report: SitemapReport | null; loading: boolean; error: string | null; onSelect: (site: string, sm: SitemapDetail) => void }) {
  if (loading && !report) {
    return <div className="p-4 space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>;
  }
  if (error) {
    return <div className="p-6 text-sm text-destructive">{error}</div>;
  }
  if (!report || report.report.length === 0) {
    return <div className="p-8 text-center text-sm text-muted-foreground">No sitemap data yet.</div>;
  }
  return (
    <div className="p-4 space-y-5">
      {report.report.map((site) => (
        <div key={site.siteUrl} className="rounded-lg border border-border bg-surface-1 overflow-hidden">
          <div className="p-3 border-b border-border flex items-center justify-between flex-wrap gap-2">
            <div>
              <div className="text-sm font-medium">{site.siteUrl}</div>
              <div className="text-xs text-muted-foreground">
                {site.totals.sitemaps} sitemap{site.totals.sitemaps === 1 ? "" : "s"} · {fmtNum(site.totals.discovered)} URLs discovered · {fmtNum(site.totals.submitted)} submitted · {fmtNum(site.totals.indexed)} indexed
                {site.totals.coverage !== null && ` · ${fmtPct(site.totals.coverage)} coverage`}
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs">
              {site.totals.errors > 0 ? (
                <span className="flex items-center gap-1 text-destructive"><AlertTriangle className="size-3.5" /> {site.totals.errors} errors</span>
              ) : (
                <span className="flex items-center gap-1 text-success"><CheckCircle2 className="size-3.5" /> No errors</span>
              )}
              {site.totals.warnings > 0 && (
                <span className="flex items-center gap-1 text-warning"><AlertTriangle className="size-3.5" /> {site.totals.warnings} warnings</span>
              )}
            </div>
          </div>

          {site.sitemaps.length === 0 ? (
            <div className="p-4 text-sm text-muted-foreground">No sitemap submitted to Search Console for this property.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sitemap</TableHead>
                  <TableHead className="text-right">Discovered</TableHead>
                  <TableHead className="text-right">Submitted</TableHead>
                  <TableHead className="text-right">Indexed</TableHead>
                  <TableHead className="text-right">Coverage</TableHead>
                  <TableHead>Last crawl</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {site.sitemaps.map((sm) => (
                  <TableRow
                    key={sm.path}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => onSelect(site.siteUrl, sm)}
                  >
                    <TableCell className="max-w-[320px] truncate font-mono text-xs">
                      <span className="inline-flex items-center gap-1">
                        <ChevronRight className="size-3.5 text-muted-foreground" />
                        {sm.path}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{sm.discoveredUrls === null ? "—" : fmtNum(sm.discoveredUrls)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtNum(sm.submitted)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtNum(sm.indexed)}</TableCell>
                    <TableCell className="text-right tabular-nums">{sm.coverage === null ? "—" : fmtPct(sm.coverage)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{fmtDateTime(sm.lastDownloaded)}</TableCell>
                    <TableCell className="text-xs">
                      {sm.errors > 0 ? (
                        <span className="text-destructive flex items-center gap-1"><AlertTriangle className="size-3.5" /> {sm.errors} err</span>
                      ) : sm.isPending ? (
                        <span className="text-warning">Pending</span>
                      ) : (
                        <span className="text-success flex items-center gap-1"><CheckCircle2 className="size-3.5" /> OK</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      ))}
      <p className="text-xs text-muted-foreground">
        Generated {fmtDateTime(report.generatedAt)}. Discovered counts are live from each sitemap.xml; submitted/indexed/last-crawl reflect Search Console's most recent fetch.
      </p>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, tone, loading }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; tone: string; loading: boolean }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className={cn("size-4", tone)} /> {label}
      </div>
      <div className="mt-1 text-2xl font-display font-semibold tabular-nums">
        {loading ? <Skeleton className="h-7 w-24" /> : value}
      </div>
    </Card>
  );
}

function RowsTable({ rows, keyLabel, loading }: { rows: GscRow[]; keyLabel: string; loading: boolean }) {
  if (loading) {
    return (
      <div className="p-4 space-y-2">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}
      </div>
    );
  }
  if (!rows.length) {
    return <div className="p-8 text-center text-sm text-muted-foreground">No data yet for this range.</div>;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{keyLabel}</TableHead>
          <TableHead className="text-right">Clicks</TableHead>
          <TableHead className="text-right">Impressions</TableHead>
          <TableHead className="text-right">CTR</TableHead>
          <TableHead className="text-right">Position</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow key={i}>
            <TableCell className="max-w-[420px] truncate font-mono text-xs">{r.keys?.[0] ?? "—"}</TableCell>
            <TableCell className="text-right tabular-nums">{fmtNum(r.clicks)}</TableCell>
            <TableCell className="text-right tabular-nums">{fmtNum(r.impressions)}</TableCell>
            <TableCell className="text-right tabular-nums">{fmtPct(r.ctr)}</TableCell>
            <TableCell className="text-right tabular-nums">{r.position.toFixed(1)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function statusTone(verdict: string | null): { label: string; tone: string } {
  switch (verdict) {
    case "PASS": return { label: "Indexed", tone: "bg-success/15 text-success border-success/30" };
    case "PARTIAL": return { label: "Partial", tone: "bg-warning/15 text-warning border-warning/30" };
    case "FAIL": return { label: "Not indexed", tone: "bg-destructive/15 text-destructive border-destructive/30" };
    case "NEUTRAL": return { label: "Excluded", tone: "bg-muted text-muted-foreground border-border" };
    default: return { label: "Unknown", tone: "bg-muted text-muted-foreground border-border" };
  }
}

function SitemapDrilldown({
  ctx, data, loading, error, onClose, onLoadMore,
}: {
  ctx: DrilldownContext | null;
  data: EntriesResponse | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onLoadMore: () => void | Promise<void>;
}) {
  const open = ctx !== null;
  const sm = ctx?.sitemap;
  const discovered = data?.discovered ?? sm?.discoveredUrls ?? null;
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const hasMore = !!data?.hasMore;

  useEffect(() => {
    if (!open || !hasMore || loading) return;
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) onLoadMore();
    }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [open, hasMore, loading, onLoadMore, data?.entries.length]);

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto">
        <SheetHeader className="space-y-1">
          <SheetTitle className="text-base flex items-center gap-2">
            <MapIcon className="size-4 text-primary" /> Sitemap drilldown
          </SheetTitle>
          <SheetDescription className="font-mono text-xs break-all">{sm?.path}</SheetDescription>
        </SheetHeader>

        {sm && (
          <div className="grid grid-cols-3 gap-2 mt-4">
            <MiniStat label="Discovered" value={discovered === null ? "—" : fmtNum(discovered)} />
            <MiniStat label="Submitted" value={fmtNum(sm.submitted)} />
            <MiniStat label="Indexed" value={fmtNum(sm.indexed)} />
          </div>
        )}

        {data && (
          <div className="mt-3 rounded-lg border border-border bg-surface-1 p-3 text-xs text-muted-foreground">
            Showing {data.entries.length} of {fmtNum(data.discovered)} discovered URL{data.discovered === 1 ? "" : "s"} ·{" "}
            <span className="text-success font-medium">{data.indexedCount} indexed</span> ·{" "}
            <span className="text-destructive font-medium">{data.inspectedCount - data.indexedCount} not indexed</span>
          </div>
        )}

        {error && <div className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 text-destructive px-3 py-2 text-sm">{error}</div>}

        <div className="mt-4">
          {loading && !data ? (
            <div className="space-y-2">
              {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : data && data.entries.length > 0 ? (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>URL</TableHead>
                    <TableHead className="w-[110px]">Status</TableHead>
                    <TableHead className="w-[140px] whitespace-nowrap">Last crawl</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.entries.map((e) => {
                    const s = statusTone(e.indexStatus);
                    return (
                      <TableRow key={e.url}>
                        <TableCell className="max-w-[320px]">
                          <a
                            href={e.url}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="font-mono text-xs text-primary hover:underline inline-flex items-center gap-1 truncate"
                            title={e.url}
                          >
                            <span className="truncate">{e.url.replace(/^https?:\/\//, "")}</span>
                            <ExternalLink className="size-3 shrink-0" />
                          </a>
                          {e.coverageState && (
                            <div className="text-[10px] text-muted-foreground mt-0.5">{e.coverageState}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={cn("text-[10px] font-medium", s.tone)}>
                            {e.inspectError ? "Inspect failed" : s.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {fmtDateTime(e.lastCrawlTime)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              {hasMore && (
                <div ref={sentinelRef} className="py-4 flex justify-center">
                  <Button size="sm" variant="outline" className="gap-2" onClick={() => onLoadMore()} disabled={loading}>
                    <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
                    {loading ? "Loading…" : `Load more (${fmtNum(data.discovered - data.entries.length)} remaining)`}
                  </Button>
                </div>
              )}
              {!hasMore && data.entries.length > 0 && (
                <div className="py-3 text-center text-xs text-muted-foreground">
                  End of sitemap · {data.entries.length} of {fmtNum(data.discovered)} URLs loaded
                </div>
              )}
            </>
          ) : data ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Sitemap has no &lt;url&gt; entries.</div>
          ) : null}
        </div>


        <p className="text-xs text-muted-foreground mt-4">
          Top URLs are ranked by sitemap priority then most-recent lastmod. Index status comes from the Search Console URL Inspection API and is subject to its daily per-site quota.
        </p>
      </SheetContent>
    </Sheet>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface-1 p-3">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="text-xl font-display font-semibold tabular-nums mt-0.5">{value}</div>
    </div>
  );
}
