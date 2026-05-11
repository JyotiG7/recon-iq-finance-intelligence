## Goal

Replace the current mock Upload Center and static Reconciliation Engine with a real, end-to-end flow:

1. Upload one or two ledger files (Excel/CSV).
2. AI suggests column mappings; user confirms.
3. Validate rows and preview the parsed dataset.
4. Stage the dataset, jump to the Engine, and run a real auto-match (exact + fuzzy + many-to-many) with confidence scores.

All processing stays client-side (no backend). Mock data remains as a fallback / demo seed.

---

## 1. Upload Center — real parsing flow

File: `src/pages/UploadCenter.tsx` (rewrite) + new helpers under `src/lib/recon/`.

Steps the user goes through:

```text
Drop  →  Parse  →  AI map columns  →  Validate  →  Preview  →  Stage for matching
```

- **Parsing**
  - Add `xlsx` (SheetJS) for `.xlsx` and `papaparse` for `.csv`.
  - New `src/lib/recon/parseFile.ts` returns `{ headers: string[]; rows: Record<string, unknown>[]; sheetName }`. Supports multi-sheet xlsx with a sheet picker if >1 sheet.
- **AI column mapping** (`src/lib/recon/mapColumns.ts`)
  - Heuristic scorer: normalize header (lowercase, strip non-alnum) and score against synonyms for each canonical field: `reference`, `date`, `amount`, `party`, `description`, `secondary_ref`, `currency`.
  - Returns `{ source, target, confidence, alternatives }[]`. Confidence derived from match strength + sample-value type checks (e.g., parseable date, numeric).
  - UI: editable mapping table — user can change `Mapped to` via a `Select`, mark as `Ignore`, or accept all. Show alternative suggestions on hover.
- **Validation** (`src/lib/recon/validate.ts`)
  - Required fields: `reference`, `date`, `amount`.
  - Per-row checks: date parseable, amount numeric, reference non-empty, duplicate reference detection (warning).
  - Returns `{ rows: ParsedTxn[]; errors: RowIssue[]; warnings: RowIssue[]; stats }`.
  - UI: green/amber/red banner with counts; expandable list of first 20 issues with row numbers.
- **Preview**
  - Virtualized-ish table (first 100 rows) of the normalized dataset using mapped column names.
  - Reference normalization preview (uppercase, strip prefixes like `INV-`, `#`, leading zeros) shown inline as `INV-001234 → 1234`.
- **Stage**
  - "Use as Source A" / "Use as Source B" buttons.
  - Persists to a new Zustand store `useUploadStore` (`src/lib/stores/upload.ts`) with `{ sourceA?: Dataset; sourceB?: Dataset }`.
  - Once both sides exist, CTA "Open in Reconciliation Engine →" navigates to `/engine`.

Empty state when only one side is staged: nudge to upload the counter-source or load the demo bank file.

---

## 2. Reconciliation Engine — real auto-match

File: `src/pages/ReconciliationEngine.tsx` (refactor) + new `src/lib/recon/match.ts`.

**Matching algorithm (pure TS, deterministic):**

1. **Normalize** both sides (reuse normalization from upload).
2. **Exact pass**: group by `(normalizedRef, amount, date±0d)`. Pair 1:1 matches → `confidence: 100`, `type: exact`.
3. **Fuzzy pass** on remaining rows. Score = weighted sum of:
   - Reference similarity (Levenshtein ratio on normalized refs) — weight 0.45
   - Amount closeness (`1 - |Δ|/max(|a|,|b|)`, capped) — weight 0.35
   - Date proximity (decay over ±7 days) — weight 0.15
   - Party/description token overlap (Jaccard) — weight 0.05
   - Pairs with score ≥ 0.6 emitted as `fuzzy` with `confidence = round(score*100)`. Variance = `aAmount - bAmount`.
4. **Many-to-many pass**: for unmatched rows sharing a normalized reference key or party+date bucket, run a small subset-sum (limit n≤6 per side, pruned) to find groups whose totals match within tolerance. Emit `one_to_many`, `many_to_one`, or `many_to_many` with confidence based on amount delta + reference cohesion.
5. **Suggested pass**: residual fuzzy candidates with score 0.45–0.6 → `type: suggested`, surfaced for human review.
6. **Unmatched**: anything left → routed to a panel; one-click "Create exception".

Each emitted `MatchRow` keeps reasoning strings and `features[]` so the existing Explain drawer keeps working.

**UI changes:**

- Source A / Source B panels read from `useUploadStore` if present; otherwise fall back to existing `sampleTransactionsA/B`.
- "Run AI auto-match" button now actually invokes `runMatch(sourceA, sourceB)`; the existing 5-step animation maps 1:1 to algorithm phases (parse → normalize → exact → fuzzy → score). Steps advance as each phase completes (each phase wrapped in `await new Promise(setTimeout)` to keep the cinematic feel even on small datasets).
- Summary chips, match table, accept/reject, and Explain drawer keep their current look but are driven by the live results.
- New "Unmatched" tab/section under the match table with the residual rows from each source.

---

## 3. Shared library layout

```text
src/lib/recon/
  parseFile.ts        // xlsx + csv parsing
  mapColumns.ts       // AI-style heuristic mapper + canonical fields
  validate.ts         // row-level validation, dedupe checks
  normalize.ts        // reference + amount + date normalization
  similarity.ts       // levenshtein, jaccard, date decay
  match.ts            // exact / fuzzy / m:m pipeline → MatchRow[]
  types.ts            // Dataset, ParsedTxn, MappingResult, MatchRunResult

src/lib/stores/
  upload.ts           // staged Source A / Source B datasets
```

Types extend (not replace) existing `MatchRow`/`Transaction` so the rest of the app keeps working.

---

## 4. Demo & fallback behavior

- "Use demo file" in Upload Center now generates a real in-memory CSV from existing mock fixtures and runs it through the same parse → map → validate flow, so the demo path exercises the real pipeline.
- If user opens Engine without staged datasets, show a banner: "Using demo dataset — upload your own in the Upload Center" plus a button to navigate.

---

## 5. Out of scope (kept for later)

- Server-side / streaming parse for >100k rows (current cap: ~50k client-side).
- Persistence of uploaded datasets across reload (Cloud).
- ML-trained mapper (current mapper is heuristic but presented as AI in UI).
- Multi-currency FX conversion in matcher (assumes single currency per dataset; flagged as warning if mixed).

---

## Technical notes

- New deps: `xlsx`, `papaparse`, `@types/papaparse`.
- All matching runs on the main thread; for >5k×5k we chunk the fuzzy pass with `requestIdleCallback` fallback to keep UI responsive. No web worker in this iteration.
- Reference normalization rule set is centralized so Upload preview and Engine matcher can never drift.
- No design-token changes; reuses existing `gradient-ai`, `surface-*`, `ConfidenceBar`, `MatchTypeBadge`.
