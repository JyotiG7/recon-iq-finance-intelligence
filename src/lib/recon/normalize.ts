export function normalizeReference(raw: string): string {
  if (!raw) return "";
  let s = String(raw).toUpperCase().trim();
  // strip common prefixes/separators
  s = s.replace(/^(INV|INVOICE|BILL|PAY|PAYMENT|REF|DOC|TXN|GLB|PO)[-_/#:\s]*/i, "");
  s = s.replace(/[#\s]/g, "");
  // strip trailing installment letters like 2104A / 2104B (keep root only)
  const installment = s.match(/^([A-Z0-9]+?)([A-Z])$/);
  if (installment && /\d/.test(installment[1])) s = installment[1];
  // strip leading zeros from numeric tail
  s = s.replace(/^0+(?=\d)/, "");
  return s;
}

export function normalizeAmount(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  let s = String(raw).trim();
  const negative = /^\(.*\)$/.test(s) || /-$/.test(s);
  s = s.replace(/[(),$£€₹\s]/g, "").replace(/-$/, "");
  const n = parseFloat(s);
  if (!Number.isFinite(n)) return null;
  return negative && n > 0 ? -n : n;
}

export function normalizeDate(raw: unknown): string | null {
  if (raw == null || raw === "") return null;
  // Excel serial number
  if (typeof raw === "number" && raw > 20000 && raw < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + raw * 86400000);
    return toISO(d);
  }
  const s = String(raw).trim();
  // ISO already
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  // dd/mm/yyyy or mm/dd/yyyy
  const m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (m) {
    let [, a, b, y] = m;
    let yr = parseInt(y, 10);
    if (yr < 100) yr += 2000;
    // Heuristic: if first > 12, it's day-first
    const first = parseInt(a, 10);
    const second = parseInt(b, 10);
    const day = first > 12 ? first : second > 12 ? second : first;
    const mon = first > 12 ? second : second > 12 ? first : second;
    const d = new Date(Date.UTC(yr, mon - 1, day));
    if (!isNaN(d.getTime())) return toISO(d);
  }
  const d = new Date(s);
  if (!isNaN(d.getTime())) return toISO(d);
  return null;
}

function toISO(d: Date) {
  return d.toISOString().slice(0, 10);
}
