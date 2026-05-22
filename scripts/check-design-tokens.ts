#!/usr/bin/env bun
/**
 * Design token enforcement for ReconIQ UI.
 *
 * Scans src/components and src/pages for raw color / spacing literals that
 * bypass the semantic token system (defined in src/index.css + tailwind.config.ts).
 *
 * Flagged patterns:
 *   1. Hex colors anywhere in source         (#fff, #1a1a2e, #abcdef12)
 *   2. rgb()/rgba()/hsl()/hsla() literals    (in JSX/className/style)
 *   3. Named Tailwind color utilities        (text-white, bg-red-500, border-gray-200…)
 *   4. Arbitrary Tailwind values with raw    (bg-[#fff], text-[rgb(…)],
 *      colors or hard-coded spacing/sizing    p-[12px], w-[300px], m-[2rem]…)
 *
 * Per-line opt-out: append "// allow-raw-token" or "{/* allow-raw-token *\/}".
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
const COLOR_PROPS = "bg|text|border|ring|from|to|via|fill|stroke|outline|divide|placeholder|caret|shadow";

const PATTERNS: { name: string; re: RegExp; hint: string }[] = [
  {
    name: "hex-color",
    re: /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/,
    hint: "Use a semantic token (text-foreground, bg-card, text-primary…) instead of a raw hex.",
  },
  {
    name: "css-color-fn",
    re: /\b(?:rgb|rgba|hsl|hsla)\(\s*\d/,
    hint: "Define the color as an HSL CSS variable in index.css and reference it via the token.",
  },
  {
    name: "tailwind-named-color",
    re: new RegExp(
      `(?<![\\w-])(?:${COLOR_PROPS})-(?:white|black|transparent|current|inherit|(?:${TAILWIND_PALETTES.join("|")})-(?:50|100|200|300|400|500|600|700|800|900|950))(?![\\w-])`,
    ),
    hint: "Replace named palette utilities (e.g. bg-red-500) with semantic tokens (bg-destructive).",
  },
  {
    name: "arbitrary-raw-value",
    // bg-[#fff], text-[rgb(…)], p-[12px], w-[300px], m-[2rem], gap-[8px]…
    re: /\b[a-z-]+-\[(?:#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla)\([^\]]+\)|-?\d*\.?\d+(?:px|rem|em|vh|vw))\]/,
    hint: "Avoid arbitrary raw values; use Tailwind spacing scale or a CSS token.",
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
