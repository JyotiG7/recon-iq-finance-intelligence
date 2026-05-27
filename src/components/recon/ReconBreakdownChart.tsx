import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from "recharts";
import { fmtCurrency } from "@/lib/format";
import type { MatchRow } from "@/lib/types";
import type { ParsedTxn } from "@/lib/recon/types";

interface Props {
  matches: MatchRow[];
  unmatched: { a: ParsedTxn[]; b: ParsedTxn[] };
  period?: string;
}

type Slice = {
  key: "exact" | "suggested" | "rejected" | "unmatched";
  label: string;
  count: number;
  amount: number;
  fill: string;
};

const SLICES: Record<Slice["key"], { label: string; cssVar: string }> = {
  exact:      { label: "Exact match",     cssVar: "hsl(var(--success))" },
  suggested:  { label: "Suggested match", cssVar: "hsl(var(--ai))" },
  rejected:   { label: "Rejected",        cssVar: "hsl(var(--danger))" },
  unmatched:  { label: "Unmatched",       cssVar: "hsl(var(--warning))" },
};

function sumAmount(m: MatchRow): number {
  const a = m.aSide.reduce((s, t) => s + Math.abs(t.amount), 0);
  const b = m.bSide.reduce((s, t) => s + Math.abs(t.amount), 0);
  return Math.max(a, b);
}

export function ReconBreakdownChart({ matches, unmatched, period }: Props) {
  const data = useMemo<Slice[]>(() => {
    const exactMatches = matches.filter((m) => m.type === "exact" && m.status !== "rejected");
    const suggestedMatches = matches.filter(
      (m) => m.type !== "exact" && m.status !== "rejected",
    );
    const rejected = matches.filter((m) => m.status === "rejected");
    const unmatchedAmt =
      unmatched.a.reduce((s, t) => s + Math.abs(t.amount), 0) +
      unmatched.b.reduce((s, t) => s + Math.abs(t.amount), 0);
    const unmatchedCount = unmatched.a.length + unmatched.b.length;

    return [
      {
        key: "exact",
        label: SLICES.exact.label,
        count: exactMatches.length,
        amount: exactMatches.reduce((s, m) => s + sumAmount(m), 0),
        fill: SLICES.exact.cssVar,
      },
      {
        key: "suggested",
        label: SLICES.suggested.label,
        count: suggestedMatches.length,
        amount: suggestedMatches.reduce((s, m) => s + sumAmount(m), 0),
        fill: SLICES.suggested.cssVar,
      },
      {
        key: "rejected",
        label: SLICES.rejected.label,
        count: rejected.length,
        amount: rejected.reduce((s, m) => s + sumAmount(m), 0),
        fill: SLICES.rejected.cssVar,
      },
      {
        key: "unmatched",
        label: SLICES.unmatched.label,
        count: unmatchedCount,
        amount: unmatchedAmt,
        fill: SLICES.unmatched.cssVar,
      },
    ];
  }, [matches, unmatched]);

  const totalCount = data.reduce((s, d) => s + d.count, 0);
  const totalAmount = data.reduce((s, d) => s + d.amount, 0);

  return (
    <div className="rounded-xl border border-border bg-surface-1 shadow-card p-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
            Reconciliation breakdown
          </div>
          <div className="font-display text-base font-semibold">
            {period ? `Period ${period}` : "Current period"}
          </div>
        </div>
        <div className="text-right text-[11px] text-muted-foreground">
          <div>{totalCount} transactions</div>
          <div className="font-mono tabular">{fmtCurrency(totalAmount)}</div>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ChartBlock title="Transactions" valueKey="count" data={data} formatter={(v) => `${v}`} />
        <ChartBlock title="Amount" valueKey="amount" data={data} formatter={(v) => fmtCurrency(Number(v))} />
      </div>
    </div>
  );
}

function ChartBlock({
  title,
  valueKey,
  data,
  formatter,
}: {
  title: string;
  valueKey: "count" | "amount";
  data: Slice[];
  formatter: (v: number | string) => string;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface-2/40 p-3">
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">{title}</div>
      <div className="h-44">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
              tickLine={false}
              axisLine={{ stroke: "hsl(var(--border))" }}
              interval={0}
            />
            <YAxis
              tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
              tickLine={false}
              axisLine={{ stroke: "hsl(var(--border))" }}
              tickFormatter={(v) => (valueKey === "amount" ? fmtCurrency(Number(v)) : String(v))}
              width={valueKey === "amount" ? 70 : 30}
            />
            <Tooltip
              cursor={{ fill: "hsl(var(--surface-2))" }}
              contentStyle={{
                background: "hsl(var(--surface-1))",
                border: "1px solid hsl(var(--border))",
                borderRadius: 8,
                fontSize: 12,
              }}
              formatter={(v) => formatter(v as number)}
            />
            <Bar dataKey={valueKey} radius={[6, 6, 0, 0]}>
              {data.map((d) => (
                <Cell key={d.key} fill={d.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
