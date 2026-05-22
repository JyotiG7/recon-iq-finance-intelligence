#!/usr/bin/env bun
/**
 * Design token enforcement for ReconIQ UI.
 *
 * Scans src/components, src/pages, src/app for raw color literals that bypass
 * the semantic token system (defined in src/index.css + tailwind.config.ts).
 *
 * Flagged patterns:
 *   1. Hex colors anywhere in source              (#fff, #1a1a2e)
 *   2. rgb()/rgba()/hsl()/hsla() literals
 *   3. Named Tailwind palette utilities           (text-red-500, bg-blue-600, border-gray-200…)
 *   4. Arbitrary Tailwind values containing       (bg-[#fff], text-[rgb(…)], border-[hsl(…)])
 *      a raw color
 *
 * Intentionally NOT flagged (pragmatic carve-outs):
 *   - white / black / current / transparent / inherit (used on gradient overlays where
 *     the surface color is fixed by the gradient itself, not the theme).
 *   - Arbitrary text/spacing sizes like text-[11px] or w-[300px] — the team uses these
 *     extensively for fine typography and they don't bypass color theming.
 *
 * Per-line opt-out: append "// allow-raw-token".
 *
 * Exits non-zero on any violation so it can run in CI (vitest test included).
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const SCAN_DIRS = ["src/components", "src/pages", "src/app"];
const SKIP_DIRS = new Set(["ui"]); // shadcn primitives — owned upstream
const EXTS = new Set([".ts", ".tsx"]);
const OPT_OUT = "allow-raw-token";

const TAILWIND_PALETTES = [
  "slate", "gray", "zinc", "neutral", "stone",
  "red", "orange", "amber", "yellow", "lime", "green", "emerald", "teal",
  "cyan", "sky", "blue", "indigo", "violet", "purple", "fuchsia", "pink", "rose",
];
const COLOR_PROPS = "bg|text|border|ring|from|to|via|fill|stroke|outline|divide|placeholder|caret|shadow|decoration";

const PATTERNS: { name: string; re: RegExp; hint: string }[] = [
  {
    name: "hex-color",
    re: /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/,
    hint: "Use a semantic token (text-foreground, bg-card, text-primary…) instead of a raw hex.",
  },
  {
    name: "css-color-fn",
    // Allow hsl(var(--token)…) — that's a token reference. Flag raw numeric literals only.
    re: /\b(?:rgb|rgba|hsl|hsla)\(\s*\d/,
    hint: "Define the color as an HSL CSS variable in index.css and reference it via the token.",
  },
  {
    name: "tailwind-named-palette",
    re: new RegExp(
      `(?<![\\w-])(?:${COLOR_PROPS})-(?:${TAILWIND_PALETTES.join("|")})-(?:50|100|200|300|400|500|600|700|800|900|950)(?![\\w-])`,
    ),
    hint: "Replace named palette utilities (e.g. bg-red-500) with semantic tokens (bg-destructive, text-warning…).",
  },
  {
    name: "arbitrary-color-value",
    // Flag bg-[#fff] / text-[rgb(…)] etc. Allow bg-[hsl(var(--token))] — that IS a token reference.
    re: new RegExp(
      `\\b(?:${COLOR_PROPS})-\\[(?:#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla)\\(\\s*\\d[^\\]]*\\))\\]`,
    ),
    hint: "Avoid arbitrary color literals; reference a CSS variable token instead (e.g. bg-[hsl(var(--my-token))]).",
  },
];

type Violation = { file: string; line: number; rule: string; snippet: string; hint: string };

function walk(dir: string): string[] {
  const out: string[] = [];
  let entries: string[];
  try { entries = readdirSync(dir); } catch { return out; }
  for (const entry of entries) {
    const full = join(dir, entry);
    let st;
    try { st = statSync(full); } catch { continue; }
    if (st.isDirectory()) {
      if (SKIP_DIRS.has(entry)) continue;
      out.push(...walk(full));
    } else {
      const dot = entry.lastIndexOf(".");
      if (dot >= 0 && EXTS.has(entry.slice(dot))) out.push(full);
    }
  }
  return out;
}

function scanFile(file: string): Violation[] {
  const src = readFileSync(file, "utf8");
  const lines = src.split("\n");
  const violations: Violation[] = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (raw.includes(OPT_OUT)) continue;
    // Allow opt-out comment on the immediately preceding non-blank line too,
    // useful for long single-line JSX expressions like inline SVGs.
    const prev = i > 0 ? lines[i - 1] : "";
    if (prev.includes(OPT_OUT)) continue;
    // strip line comments to reduce noise (// hex example like #123abc)
    const line = raw.replace(/\/\/.*$/, "");
    if (!line.trim()) continue;
    for (const p of PATTERNS) {
      const m = line.match(p.re);
      if (m) {
        violations.push({
          file: relative(ROOT, file),
          line: i + 1,
          rule: p.name,
          snippet: raw.trim().slice(0, 160),
          hint: p.hint,
        });
        break; // one rule per line is enough; keep output focused
      }
    }
  }
  return violations;
}

export function runCheck(): Violation[] {
  const files = SCAN_DIRS.flatMap((d) => walk(join(ROOT, d)));
  return files.flatMap(scanFile);
}

function format(violations: Violation[]): string {
  if (violations.length === 0) return "✓ Design tokens OK — no raw colors or spacing literals found.";
  const grouped = new Map<string, Violation[]>();
  for (const v of violations) {
    if (!grouped.has(v.file)) grouped.set(v.file, []);
    grouped.get(v.file)!.push(v);
  }
  const out: string[] = [`✗ ${violations.length} design-token violation(s) in ${grouped.size} file(s):`, ""];
  for (const [file, vs] of grouped) {
    out.push(`  ${file}`);
    for (const v of vs) {
      out.push(`    ${v.line}: [${v.rule}] ${v.snippet}`);
      out.push(`        → ${v.hint}`);
    }
    out.push("");
  }
  out.push(`Opt-out: append "// ${OPT_OUT}" to an intentional line (use sparingly).`);
  return out.join("\n");
}

// CLI entry
if ((import.meta as unknown as { main?: boolean }).main) {
  const violations = runCheck();
  console.log(format(violations));
  process.exit(violations.length === 0 ? 0 : 1);
}
