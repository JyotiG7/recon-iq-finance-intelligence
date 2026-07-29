/**
 * Cloud persistence for reconciliation working data.
 *
 * Uploaded datasets, engine results and the exceptions workspace used to live
 * only in the browser (IndexedDB / memory), so they vanished when the browser
 * evicted local storage or when the user signed in from another device.
 * These helpers mirror that state into Lovable Cloud so it survives.
 *
 * All writes are fire-and-forget + debounced; local stores remain the fast
 * cache and the source of truth for the current session.
 */
import { supabase } from "@/integrations/supabase/client";
import type { Dataset, ParsedTxn } from "@/lib/recon/types";
import type { MatchRow } from "@/lib/types";
import type { EngineStats } from "@/lib/stores/engineStats";

export interface CloudResults {
  matches: MatchRow[];
  unmatchedA: ParsedTxn[];
  unmatchedB: ParsedTxn[];
  carried?: { a: ParsedTxn[]; b: ParsedTxn[] } | null;
  stats?: EngineStats | null;
  hasResults: boolean;
}

export interface CloudExceptionState {
  items: unknown[];
  audit: unknown[];
  analyses: Record<string, unknown>;
  categoryOverrides: Record<string, unknown>;
}

// ---- helpers -------------------------------------------------------------

const timers = new Map<string, ReturnType<typeof setTimeout>>();

/** Debounce a keyed async write so rapid state updates collapse into one call. */
function debounced(key: string, fn: () => Promise<void>, ms = 600) {
  const existing = timers.get(key);
  if (existing) clearTimeout(existing);
  timers.set(
    key,
    setTimeout(() => {
      timers.delete(key);
      void fn().catch((e) => console.error(`[persistence] ${key} failed`, e));
    }, ms),
  );
}

const ROW_CAP = 5000;
const cap = <T,>(rows: T[] | undefined) => (rows ?? []).slice(0, ROW_CAP);

// ---- datasets ------------------------------------------------------------

export async function saveDatasetToCloud(
  orgId: string,
  reconKey: string,
  side: "A" | "B",
  dataset: Dataset,
) {
  const payload = { ...dataset, rows: cap(dataset.rows) };
  const { error } = await supabase
    .from("recon_datasets")
    .upsert(
      {
        organization_id: orgId,
        recon_key: reconKey,
        side,
        payload: payload as unknown as never,
        staged_at: new Date().toISOString(),
      },
      { onConflict: "organization_id,recon_key,side" },
    );
  if (error) throw error;
}

export function queueDatasetSave(orgId: string, reconKey: string, side: "A" | "B", dataset: Dataset) {
  debounced(`ds:${reconKey}:${side}`, () => saveDatasetToCloud(orgId, reconKey, side, dataset));
}

export function queueDatasetDelete(orgId: string, reconKey: string, side?: "A" | "B") {
  debounced(`ds-del:${reconKey}:${side ?? "all"}`, async () => {
    let q = supabase.from("recon_datasets").delete().eq("organization_id", orgId).eq("recon_key", reconKey);
    if (side) q = q.eq("side", side);
    const { error } = await q;
    if (error) throw error;
  });
}

// ---- results -------------------------------------------------------------

export async function saveResultsToCloud(orgId: string, reconKey: string, results: CloudResults) {
  const { error } = await supabase.from("recon_results").upsert(
    {
      organization_id: orgId,
      recon_key: reconKey,
      matches: cap(results.matches) as unknown as never,
      unmatched_a: cap(results.unmatchedA) as unknown as never,
      unmatched_b: cap(results.unmatchedB) as unknown as never,
      carried: (results.carried
        ? { a: cap(results.carried.a), b: cap(results.carried.b) }
        : null) as unknown as never,
      stats: (results.stats ?? null) as unknown as never,
      has_results: results.hasResults,
    },
    { onConflict: "organization_id,recon_key" },
  );
  if (error) throw error;
}

export function queueResultsSave(orgId: string, reconKey: string, results: CloudResults) {
  debounced(`res:${reconKey}`, () => saveResultsToCloud(orgId, reconKey, results));
}

export function queueResultsDelete(orgId: string, reconKey: string) {
  debounced(`res-del:${reconKey}`, async () => {
    const { error } = await supabase
      .from("recon_results")
      .delete()
      .eq("organization_id", orgId)
      .eq("recon_key", reconKey);
    if (error) throw error;
  });
}

// ---- load ----------------------------------------------------------------

export interface LoadedReconData {
  datasets: { A?: Dataset; B?: Dataset; stagedAtA?: number; stagedAtB?: number };
  results?: CloudResults;
}

export async function loadReconDataFromCloud(orgId: string, reconKey: string): Promise<LoadedReconData> {
  const [dsRes, resRes] = await Promise.all([
    supabase
      .from("recon_datasets")
      .select("side,payload,staged_at")
      .eq("organization_id", orgId)
      .eq("recon_key", reconKey),
    supabase
      .from("recon_results")
      .select("matches,unmatched_a,unmatched_b,carried,stats,has_results")
      .eq("organization_id", orgId)
      .eq("recon_key", reconKey)
      .maybeSingle(),
  ]);
  if (dsRes.error) throw dsRes.error;
  if (resRes.error) throw resRes.error;

  const datasets: LoadedReconData["datasets"] = {};
  for (const row of dsRes.data ?? []) {
    const ds = row.payload as unknown as Dataset;
    const at = row.staged_at ? new Date(row.staged_at).getTime() : Date.now();
    if (row.side === "A") { datasets.A = ds; datasets.stagedAtA = at; }
    else { datasets.B = ds; datasets.stagedAtB = at; }
  }

  const r = resRes.data;
  const results: CloudResults | undefined = r
    ? {
        matches: (r.matches ?? []) as unknown as MatchRow[],
        unmatchedA: (r.unmatched_a ?? []) as unknown as ParsedTxn[],
        unmatchedB: (r.unmatched_b ?? []) as unknown as ParsedTxn[],
        carried: (r.carried ?? null) as unknown as CloudResults["carried"],
        stats: (r.stats ?? null) as unknown as EngineStats | null,
        hasResults: !!r.has_results,
      }
    : undefined;

  return { datasets, results };
}

// ---- exceptions workspace ------------------------------------------------

export function queueExceptionStateSave(orgId: string, state: CloudExceptionState) {
  debounced(
    `exc:${orgId}`,
    async () => {
      const { error } = await supabase.from("recon_exception_state").upsert(
        {
          organization_id: orgId,
          items: cap(state.items) as unknown as never,
          audit: cap(state.audit) as unknown as never,
          analyses: state.analyses as unknown as never,
          category_overrides: state.categoryOverrides as unknown as never,
        },
        { onConflict: "organization_id" },
      );
      if (error) throw error;
    },
    900,
  );
}

export async function loadExceptionStateFromCloud(orgId: string): Promise<CloudExceptionState | null> {
  const { data, error } = await supabase
    .from("recon_exception_state")
    .select("items,audit,analyses,category_overrides")
    .eq("organization_id", orgId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    items: (data.items ?? []) as unknown[],
    audit: (data.audit ?? []) as unknown[],
    analyses: (data.analyses ?? {}) as Record<string, unknown>,
    categoryOverrides: (data.category_overrides ?? {}) as Record<string, unknown>,
  };
}
