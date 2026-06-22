export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const v0 = new Array(b.length + 1);
  const v1 = new Array(b.length + 1);
  for (let i = 0; i <= b.length; i++) v0[i] = i;
  for (let i = 0; i < a.length; i++) {
    v1[0] = i + 1;
    for (let j = 0; j < b.length; j++) {
      const cost = a[i] === b[j] ? 0 : 1;
      v1[j + 1] = Math.min(v1[j] + 1, v0[j + 1] + 1, v0[j] + cost);
    }
    for (let j = 0; j <= b.length; j++) v0[j] = v1[j];
  }
  return v1[b.length];
}

export function refSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const max = Math.max(a.length, b.length);
  const d = levenshtein(a, b);
  let score = 1 - d / max;
  // Substring containment bonus
  if (a.includes(b) || b.includes(a)) score = Math.max(score, 0.85);
  return Math.max(0, Math.min(1, score));
}

export function amountCloseness(a: number, b: number): number {
  if (a === 0 && b === 0) return 1;
  // Sign-agnostic: a debit on one side often appears as a credit on the
  // other (e.g. Source A -2323.00 vs Source B 2323.00 for the same Net
  // Amount). Compare magnitudes so opposite-signed equal amounts match.
  const absA = Math.abs(a);
  const absB = Math.abs(b);
  const denom = Math.max(absA, absB);
  if (denom === 0) return 0;
  const diff = Math.abs(absA - absB) / denom;
  return Math.max(0, 1 - diff * 5); // 20% delta → 0
}

export function dateProximity(a: string, b: string, windowDays = 7): number {
  const da = Date.parse(a), db = Date.parse(b);
  if (isNaN(da) || isNaN(db)) return 0;
  const days = Math.abs(da - db) / 86400000;
  if (days > windowDays) return 0;
  return 1 - days / windowDays;
}

export function tokenJaccard(a: string, b: string): number {
  const ta = new Set(tokenize(a));
  const tb = new Set(tokenize(b));
  if (!ta.size && !tb.size) return 0;
  let inter = 0;
  ta.forEach((t) => tb.has(t) && inter++);
  const uni = new Set([...ta, ...tb]).size;
  return inter / uni;
}

function tokenize(s: string): string[] {
  return (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}
