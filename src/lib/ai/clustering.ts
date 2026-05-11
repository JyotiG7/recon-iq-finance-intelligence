import type { ExceptionItem } from "@/lib/types";

export interface GraphNode {
  id: string;
  label: string;
  type: "exception" | "entity" | "vendor" | "rootcause" | "cluster";
  meta?: Record<string, string | number>;
  size: number;
  color: string;
}

export interface GraphEdge {
  source: string;
  target: string;
  type: "shared_vendor" | "shared_entity" | "shared_root_cause" | "similar_amount" | "in_cluster";
  weight: number;
}

export interface Cluster {
  id: string;
  label: string;
  exceptionIds: string[];
  rootCause: string;
  totalImpact: number;
  pattern: string;
}

const ROOT_CAUSE_LABEL: Record<string, string> = {
  timing: "Timing",
  missing_entry: "Missing entry",
  fx_revaluation: "FX revaluation",
  duplicate: "Duplicate payment",
  reference_mismatch: "Reference mismatch",
  amount_variance: "Amount variance",
};

function vendorOf(e: ExceptionItem): string | null {
  return e.transactions[0]?.party ?? null;
}

export function buildGraph(items: ExceptionItem[]): {
  nodes: GraphNode[];
  edges: GraphEdge[];
  clusters: Cluster[];
} {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  // Cluster by root cause + entity
  const groups = new Map<string, ExceptionItem[]>();
  for (const e of items) {
    const k = `${e.rootCause}::${e.entity}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(e);
  }

  const clusters: Cluster[] = [];
  let ci = 0;
  for (const [key, list] of groups) {
    if (list.length < 2) continue;
    const [rc, ent] = key.split("::");
    const id = `CL-${ci++}`;
    clusters.push({
      id,
      label: `${ROOT_CAUSE_LABEL[rc] ?? rc} · ${ent}`,
      exceptionIds: list.map((x) => x.id),
      rootCause: rc,
      totalImpact: list.reduce((a, b) => a + b.impact, 0),
      pattern: `${list.length} ${ROOT_CAUSE_LABEL[rc] ?? rc} exceptions in ${ent}`,
    });
  }

  // Entity nodes
  const entitySet = new Set(items.map((e) => e.entity));
  for (const ent of entitySet) {
    nodes.push({
      id: `E:${ent}`,
      label: ent,
      type: "entity",
      size: 22,
      color: "hsl(var(--muted-foreground))",
    });
  }

  // Vendor nodes
  const vendorMap = new Map<string, number>();
  for (const e of items) {
    const v = vendorOf(e);
    if (v) vendorMap.set(v, (vendorMap.get(v) ?? 0) + 1);
  }
  for (const [v, count] of vendorMap) {
    if (count < 1) continue;
    nodes.push({
      id: `V:${v}`,
      label: v,
      type: "vendor",
      size: 14 + count * 2,
      color: "hsl(var(--info))",
      meta: { count },
    });
  }

  // Root cause nodes
  const rcSet = new Set(items.map((e) => e.rootCause));
  for (const rc of rcSet) {
    nodes.push({
      id: `R:${rc}`,
      label: ROOT_CAUSE_LABEL[rc] ?? rc,
      type: "rootcause",
      size: 16,
      color: "hsl(var(--warning))",
    });
  }

  // Cluster nodes
  for (const c of clusters) {
    nodes.push({
      id: c.id,
      label: c.label,
      type: "cluster",
      size: 18 + c.exceptionIds.length * 3,
      color: "hsl(var(--accent-ai))",
      meta: { count: c.exceptionIds.length, impact: c.totalImpact },
    });
  }

  // Exception nodes
  for (const e of items) {
    const sevColor =
      e.priority === "critical" ? "hsl(var(--danger))"
      : e.priority === "high" ? "hsl(var(--warning))"
      : e.priority === "medium" ? "hsl(var(--info))"
      : "hsl(var(--muted-foreground))";
    nodes.push({
      id: e.id,
      label: e.id,
      type: "exception",
      size: 10 + Math.min(14, Math.log10(Math.max(1, e.impact)) * 2.4),
      color: sevColor,
      meta: { entity: e.entity, impact: e.impact, priority: e.priority, title: e.title },
    });
    edges.push({ source: e.id, target: `E:${e.entity}`, type: "shared_entity", weight: 0.3 });
    edges.push({ source: e.id, target: `R:${e.rootCause}`, type: "shared_root_cause", weight: 0.5 });
    const v = vendorOf(e);
    if (v) edges.push({ source: e.id, target: `V:${v}`, type: "shared_vendor", weight: 0.6 });
  }

  // Cluster edges
  for (const c of clusters) {
    for (const exId of c.exceptionIds) {
      edges.push({ source: exId, target: c.id, type: "in_cluster", weight: 0.9 });
    }
  }

  // Similar amount edges (±5%)
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      if (a.currency !== b.currency) continue;
      const diff = Math.abs(a.impact - b.impact) / Math.max(a.impact, b.impact, 1);
      if (diff < 0.05 && a.impact > 1000) {
        edges.push({ source: a.id, target: b.id, type: "similar_amount", weight: 0.4 });
      }
    }
  }

  return { nodes, edges, clusters };
}
