import { RotateCcw, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FIELD_LABELS, CURRENCY_LOV, APPROVAL_HIERARCHY_LOV } from "@/lib/stores/orgMetadata";

export interface FieldChange {
  from: unknown;
  to: unknown;
}

interface Props {
  changes: Record<string, FieldChange>;
  title?: string;
  onRevert?: () => void | Promise<void>;
  reverting?: boolean;
  /** Map of uuid → label so parent_entity ids render as org names. */
  orgNames?: Record<string, string>;
}

function humanise(key: string) {
  if (FIELD_LABELS[key]) return FIELD_LABELS[key];
  return key
    .split("_")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}

function renderValue(field: string, raw: unknown, orgNames?: Record<string, string>) {
  if (raw === null || raw === undefined || raw === "") {
    return <span className="text-muted-foreground">—</span>;
  }
  const s = String(raw);
  if (field === "parent_entity" && orgNames?.[s]) return orgNames[s];
  if (field === "default_currency") {
    const c = CURRENCY_LOV.find((c) => c.code === s);
    return c?.label ?? s;
  }
  if (field === "approval_hierarchy") {
    const a = APPROVAL_HIERARCHY_LOV.find((a) => a.value === s);
    return a?.label ?? s;
  }
  return s;
}

export function FieldDiffTable({ changes, title, onRevert, reverting, orgNames }: Props) {
  const entries = Object.entries(changes ?? {});
  if (entries.length === 0) return null;
  return (
    <div className="rounded-lg border border-border bg-surface-2 overflow-hidden">
      {(title || onRevert) && (
        <div className="px-3 py-2 border-b border-border flex items-center justify-between gap-2">
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
            {title ?? "Changes"}
          </div>
          {onRevert && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 gap-1.5 text-[12px]"
              onClick={onRevert}
              disabled={reverting}
            >
              {reverting ? <Loader2 className="size-3 animate-spin" /> : <RotateCcw className="size-3" />}
              Revert to before
            </Button>
          )}
        </div>
      )}
      <table className="w-full text-[12.5px]">
        <thead>
          <tr className="text-left text-[10.5px] uppercase tracking-wider text-muted-foreground bg-muted/40 border-b border-border">
            <th className="px-3 py-2 font-medium">Field</th>
            <th className="px-3 py-2 font-medium">Before</th>
            <th className="px-3 py-2 font-medium">After</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([field, change]) => {
            const isInsert = change.from === null || change.from === undefined;
            return (
              <tr key={field} className="border-b border-border last:border-0">
                <td className="px-3 py-2 font-medium text-foreground">{humanise(field)}</td>
                <td className="px-3 py-2 text-muted-foreground">
                  {isInsert ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] uppercase tracking-wider bg-muted text-muted-foreground border border-border">
                      Initial
                    </span>
                  ) : (
                    <span className="line-through">{renderValue(field, change.from, orgNames)}</span>
                  )}
                </td>
                <td className="px-3 py-2 text-success">{renderValue(field, change.to, orgNames)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
