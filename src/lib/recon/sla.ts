import type { ReconciliationSummary } from "@/lib/types";

/** Format an ISO timestamp as a relative time string. */
export function formatRelative(iso?: string | null): string {
  if (!iso) return "—";
  // Pass through legacy free-text values that aren't parseable dates.
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso;
  const diffMs = Date.now() - t;
  if (diffMs < 0) return "just now";
  const sec = Math.round(diffMs / 1000);
  if (sec < 45) return "just now";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.round(hr / 24);
  if (day < 30) return `${day}d ago`;
  return new Date(t).toLocaleDateString();
}

/**
 * Compute the live remaining SLA hours, decreasing from the recon's
 * creation/last-run timestamp. Falls back to the persisted `hoursToSla`
 * if no anchor timestamp is available.
 */
export function liveHoursToSla(r: ReconciliationSummary): number {
  const anchorIso = r.lastRunAt ?? r.createdAt;
  if (!anchorIso) return r.hoursToSla;
  const anchor = Date.parse(anchorIso);
  if (Number.isNaN(anchor)) return r.hoursToSla;
  const elapsedHrs = (Date.now() - anchor) / 3_600_000;
  return Math.round((r.slaHours ?? r.hoursToSla) - elapsedHrs);
}

/** Render the last-run cell, prefering the ISO timestamp when present. */
export function formatLastRun(r: ReconciliationSummary): string {
  if (r.lastRunAt) return formatRelative(r.lastRunAt);
  if (!r.lastRun || r.lastRun === "—") return "—";
  // Legacy ISO string stored in lastRun
  if (/^\d{4}-\d{2}-\d{2}T/.test(r.lastRun)) return formatRelative(r.lastRun);
  return r.lastRun;
}
