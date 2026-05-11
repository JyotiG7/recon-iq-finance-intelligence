import { useEffect, useRef, useState, useMemo } from "react";
import { motion } from "framer-motion";
import type { GraphNode, GraphEdge } from "@/lib/ai/clustering";

interface SimNode extends GraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx?: number | null;
  fy?: number | null;
}

interface Props {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  highlightCluster?: string | null;
}

export function RelationshipGraph({ nodes, edges, selectedId, onSelect, highlightCluster }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 800, h: 560 });
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // Resize observer
  useEffect(() => {
    if (!svgRef.current) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setSize({ w: r.width, h: r.height });
    });
    ro.observe(svgRef.current.parentElement!);
    return () => ro.disconnect();
  }, []);

  // Force simulation
  const sim = useMemo(() => {
    const n: SimNode[] = nodes.map((node, i) => ({
      ...node,
      x: size.w / 2 + Math.cos((i / nodes.length) * Math.PI * 2) * 200,
      y: size.h / 2 + Math.sin((i / nodes.length) * Math.PI * 2) * 200,
      vx: 0,
      vy: 0,
    }));
    return n;
  }, [nodes, size.w, size.h]);

  const nodeMap = useMemo(() => {
    const m = new Map<string, SimNode>();
    sim.forEach((n) => m.set(n.id, n));
    return m;
  }, [sim]);

  // Run force simulation
  useEffect(() => {
    let raf = 0;
    let alpha = 1;
    const step = () => {
      alpha *= 0.985;
      // Repulsion
      for (let i = 0; i < sim.length; i++) {
        for (let j = i + 1; j < sim.length; j++) {
          const a = sim[i], b = sim[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          let d2 = dx * dx + dy * dy;
          if (d2 < 1) d2 = 1;
          const force = (320 * alpha) / d2;
          const fx = dx * force;
          const fy = dy * force;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }
      }
      // Attraction along edges
      for (const e of edges) {
        const a = nodeMap.get(e.source);
        const b = nodeMap.get(e.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const desired = 90 + (1 - e.weight) * 60;
        const k = 0.04 * alpha * e.weight;
        const fx = ((dist - desired) / dist) * dx * k;
        const fy = ((dist - desired) / dist) * dy * k;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }
      // Center gravity
      const cx = size.w / 2, cy = size.h / 2;
      for (const n of sim) {
        n.vx += (cx - n.x) * 0.005 * alpha;
        n.vy += (cy - n.y) * 0.005 * alpha;
        n.vx *= 0.82;
        n.vy *= 0.82;
        n.x += n.vx;
        n.y += n.vy;
        // Bounds
        n.x = Math.max(20, Math.min(size.w - 20, n.x));
        n.y = Math.max(20, Math.min(size.h - 20, n.y));
      }
      setTick((t) => t + 1);
      if (alpha > 0.02) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [sim, edges, nodeMap, size]);

  const highlightSet = useMemo(() => {
    if (!selectedId && !hoverId) return null;
    const focus = selectedId ?? hoverId!;
    const set = new Set<string>([focus]);
    for (const e of edges) {
      if (e.source === focus) set.add(e.target);
      if (e.target === focus) set.add(e.source);
    }
    return set;
  }, [selectedId, hoverId, edges]);

  const clusterSet = useMemo(() => {
    if (!highlightCluster) return null;
    const set = new Set<string>([highlightCluster]);
    for (const e of edges) {
      if (e.target === highlightCluster) set.add(e.source);
    }
    return set;
  }, [highlightCluster, edges]);

  return (
    <svg
      ref={svgRef}
      width={size.w}
      height={size.h}
      onClick={() => onSelect?.(null)}
      className="w-full h-full block"
      data-tick={tick}
    >
      <defs>
        <radialGradient id="nodeGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="hsl(var(--accent-ai))" stopOpacity="0.4" />
          <stop offset="100%" stopColor="hsl(var(--accent-ai))" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Edges */}
      <g>
        {edges.map((e, i) => {
          const a = nodeMap.get(e.source);
          const b = nodeMap.get(e.target);
          if (!a || !b) return null;
          const isHighlighted = highlightSet?.has(e.source) && highlightSet?.has(e.target);
          const isCluster = clusterSet?.has(e.source) && clusterSet?.has(e.target);
          const dim = highlightSet && !isHighlighted;
          return (
            <line
              key={i}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={
                e.type === "in_cluster" ? "hsl(var(--accent-ai))"
                : e.type === "similar_amount" ? "hsl(var(--info))"
                : "hsl(var(--border))"
              }
              strokeWidth={isCluster ? 2 : isHighlighted ? 1.5 : 0.8}
              strokeOpacity={dim ? 0.08 : isCluster ? 0.7 : 0.35}
              strokeDasharray={e.type === "similar_amount" ? "3 3" : undefined}
            />
          );
        })}
      </g>

      {/* Nodes */}
      <g>
        {sim.map((n) => {
          const dim = highlightSet && !highlightSet.has(n.id);
          const isFocus = selectedId === n.id || hoverId === n.id;
          return (
            <g
              key={n.id}
              transform={`translate(${n.x}, ${n.y})`}
              onMouseEnter={() => setHoverId(n.id)}
              onMouseLeave={() => setHoverId(null)}
              onClick={(ev) => {
                ev.stopPropagation();
                onSelect?.(n.id);
              }}
              style={{ cursor: "pointer", opacity: dim ? 0.25 : 1, transition: "opacity 200ms" }}
            >
              {isFocus && <circle r={n.size + 10} fill="url(#nodeGlow)" />}
              {n.type === "cluster" && (
                <circle r={n.size + 4} fill="none" stroke={n.color} strokeWidth={1.2} strokeOpacity={0.5} strokeDasharray="2 3" />
              )}
              <circle
                r={n.size}
                fill={n.type === "exception" ? "hsl(var(--surface-2))" : n.color}
                stroke={n.color}
                strokeWidth={n.type === "exception" ? 2 : 1.5}
                fillOpacity={n.type === "exception" ? 0.95 : 0.18}
              />
              {n.type !== "exception" && (
                <text
                  textAnchor="middle"
                  dy={n.size + 12}
                  fontSize={10}
                  fill="hsl(var(--muted-foreground))"
                  style={{ pointerEvents: "none", fontFamily: "ui-monospace, monospace" }}
                >
                  {n.label.length > 20 ? n.label.slice(0, 18) + "…" : n.label}
                </text>
              )}
              {n.type === "exception" && (
                <text
                  textAnchor="middle"
                  dy={3}
                  fontSize={8}
                  fill="hsl(var(--foreground))"
                  style={{ pointerEvents: "none", fontFamily: "ui-monospace, monospace", fontWeight: 600 }}
                >
                  {n.label.replace("EXC-", "")}
                </text>
              )}
            </g>
          );
        })}
      </g>

      {/* Hover tooltip */}
      {hoverId && (() => {
        const n = nodeMap.get(hoverId);
        if (!n) return null;
        const lines: string[] = [n.label];
        if (n.meta?.title) lines.push(String(n.meta.title));
        if (n.meta?.entity) lines.push(`Entity: ${n.meta.entity}`);
        if (n.meta?.impact) lines.push(`Impact: $${Number(n.meta.impact).toLocaleString()}`);
        if (n.meta?.count) lines.push(`Connected: ${n.meta.count}`);
        const w = 200;
        const h = 18 * lines.length + 14;
        const x = Math.min(size.w - w - 8, n.x + 14);
        const y = Math.max(8, n.y - h - 8);
        return (
          <g transform={`translate(${x}, ${y})`} style={{ pointerEvents: "none" }}>
            <rect width={w} height={h} rx={6} fill="hsl(var(--popover))" stroke="hsl(var(--border))" />
            {lines.map((l, i) => (
              <text key={i} x={10} y={20 + i * 16} fontSize={11} fill="hsl(var(--foreground))">
                {l.length > 32 ? l.slice(0, 30) + "…" : l}
              </text>
            ))}
          </g>
        );
      })()}
    </svg>
  );
}
