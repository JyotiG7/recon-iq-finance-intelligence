import { describe, it, expect } from "vitest";
import { runCheck } from "../../scripts/check-design-tokens";

describe("design tokens", () => {
  it("no raw colors or spacing literals in src/components, src/pages, src/app", () => {
    const violations = runCheck();
    if (violations.length > 0) {
      // Pretty-print the failure so CI logs are actionable.
      const grouped = new Map<string, typeof violations>();
      for (const v of violations) {
        if (!grouped.has(v.file)) grouped.set(v.file, []);
        grouped.get(v.file)!.push(v);
      }
      const lines: string[] = [`${violations.length} violation(s):`];
      for (const [file, vs] of grouped) {
        lines.push(`  ${file}`);
        for (const v of vs) lines.push(`    ${v.line}: [${v.rule}] ${v.snippet}`);
      }
      throw new Error(lines.join("\n"));
    }
    expect(violations.length).toBe(0);
  });
});
