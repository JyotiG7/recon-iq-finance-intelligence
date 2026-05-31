export const fmtCurrency = (n: number, currency = "USD", compact = false) => {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: compact ? 1 : 0,
      notation: compact ? "compact" : "standard",
    }).format(n);
  } catch {
    return `${currency} ${n.toLocaleString()}`;
  }
};

export const fmtNumber = (n: number, compact = false) =>
  new Intl.NumberFormat("en-US", {
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(n);

export const fmtPct = (n: number, digits = 1) => `${n.toFixed(digits)}%`;

export const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

export const fmtDateTime = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Display a friendly entity label. Legacy records sometimes stored the active
 * organization's UUID in the `entity` field; resolve those to the org name.
 */
export const resolveEntityLabel = (
  entity: string | null | undefined,
  activeOrg?: { id?: string | null; name?: string | null } | null,
): string => {
  if (!entity) return "—";
  if (activeOrg?.id && entity === activeOrg.id && activeOrg.name) return activeOrg.name;
  if (UUID_RE.test(entity) && activeOrg?.name) return activeOrg.name;
  return entity;
};

/**
 * Sum values grouped by currency. Returns a sorted array (largest absolute
 * value first) so callers can render the top N or a "mixed" summary.
 */
export const groupByCurrency = <T>(
  items: T[],
  getCurrency: (t: T) => string | undefined,
  getValue: (t: T) => number,
): { currency: string; total: number }[] => {
  const map = new Map<string, number>();
  for (const it of items) {
    const c = (getCurrency(it) || "USD").toUpperCase();
    map.set(c, (map.get(c) ?? 0) + (getValue(it) || 0));
  }
  return Array.from(map.entries())
    .map(([currency, total]) => ({ currency, total }))
    .sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
};

/** Render a multi-currency rollup like "$12.4M · ₹68K (+1)" — compact, no FX conversion. */
export const fmtMultiCurrency = (
  buckets: { currency: string; total: number }[],
  maxShown = 2,
): string => {
  if (buckets.length === 0) return fmtCurrency(0, "USD", true);
  const shown = buckets.slice(0, maxShown).map((b) => fmtCurrency(b.total, b.currency, true));
  const extra = buckets.length - maxShown;
  return extra > 0 ? `${shown.join(" · ")} +${extra}` : shown.join(" · ");
};

