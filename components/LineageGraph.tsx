"use client";

import * as React from "react";
import type { ModelGraph, NodeKind } from "@/lib/types";
import { cn } from "@/lib/utils";

const COLS: NodeKind[] = ["source_table", "feature_table", "model_version", "deployment", "dashboard"];
const COL_LABEL: Record<NodeKind, string> = {
  source_table: "Sources",
  feature_table: "Features",
  model_version: "Model versions",
  deployment: "Deployments",
  dashboard: "Dashboards",
};

const KIND_COLOR: Record<NodeKind, string> = {
  source_table: "hsl(199 89% 55%)",
  feature_table: "hsl(158 64% 45%)",
  model_version: "hsl(258 80% 68%)",
  deployment: "hsl(38 92% 55%)",
  dashboard: "hsl(210 40% 70%)",
};

const W = 960;
const NODE_W = 150;
const NODE_H = 46;
const COL_GAP = (W - NODE_W) / (COLS.length - 1);
const ROW_GAP = 74;
const TOP = 44;

export function LineageGraph({
  model,
  highlight,
  onNodeClick,
}: {
  model: ModelGraph;
  highlight?: string[];
  onNodeClick?: (urn: string) => void;
}) {
  const highlightSet = React.useMemo(() => new Set(highlight ?? []), [highlight]);

  const positions = React.useMemo(() => {
    const pos = new Map<string, { x: number; y: number }>();
    const byCol: Record<string, typeof model.nodes> = {};
    for (const n of model.nodes) {
      (byCol[n.kind] ??= []).push(n);
    }
    let maxRows = 0;
    COLS.forEach((kind, ci) => {
      const list = byCol[kind] ?? [];
      maxRows = Math.max(maxRows, list.length);
      list.forEach((n, ri) => {
        pos.set(n.urn, { x: ci * COL_GAP, y: TOP + ri * ROW_GAP });
      });
    });
    return { pos, height: TOP + Math.max(maxRows, 1) * ROW_GAP + 10 };
  }, [model]);

  const edgeActive = (from: string, to: string) => {
    if (!highlight || highlight.length < 2) return false;
    for (let i = 0; i < highlight.length - 1; i++) {
      if (highlight[i] === from && highlight[i + 1] === to) return true;
    }
    // also highlight any edge fully inside the path set for readability
    return highlightSet.has(from) && highlightSet.has(to);
  };

  return (
    <div className="scrollbar-thin w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${positions.height}`} className="min-w-[720px]" style={{ width: "100%" }}>
        {/* column headers */}
        {COLS.map((kind, ci) => (
          <text
            key={kind}
            x={ci * COL_GAP + NODE_W / 2}
            y={20}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="hsl(215 20% 55%)"
          >
            {COL_LABEL[kind]}
          </text>
        ))}

        {/* edges */}
        {model.edges.map((e, i) => {
          const a = positions.pos.get(e.from);
          const b = positions.pos.get(e.to);
          if (!a || !b) return null;
          const x1 = a.x + NODE_W;
          const y1 = a.y + NODE_H / 2;
          const x2 = b.x;
          const y2 = b.y + NODE_H / 2;
          const mx = (x1 + x2) / 2;
          const active = edgeActive(e.from, e.to);
          return (
            <path
              key={i}
              d={`M${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
              fill="none"
              stroke={active ? "hsl(0 72% 58%)" : "hsl(215 28% 26%)"}
              strokeWidth={active ? 2.4 : 1.4}
              strokeOpacity={active ? 1 : 0.7}
            />
          );
        })}

        {/* nodes */}
        {model.nodes.map((n) => {
          const p = positions.pos.get(n.urn);
          if (!p) return null;
          const active = highlightSet.has(n.urn);
          const color = KIND_COLOR[n.kind];
          return (
            <g
              key={n.urn}
              transform={`translate(${p.x} ${p.y})`}
              className="cursor-pointer"
              onClick={() => onNodeClick?.(n.urn)}
            >
              <rect
                width={NODE_W}
                height={NODE_H}
                rx={8}
                fill="hsl(222 44% 11%)"
                stroke={active ? "hsl(0 72% 58%)" : color}
                strokeWidth={active ? 2.4 : 1.3}
                strokeOpacity={active ? 1 : 0.65}
              />
              <rect width={4} height={NODE_H} rx={2} fill={color} />
              <text x={14} y={19} fontSize="10.5" fontWeight="600" fill="hsl(210 40% 92%)">
                {truncate(n.name.split(".").pop() || n.name, 20)}
              </text>
              <text x={14} y={34} fontSize="9" fill="hsl(215 20% 58%)">
                {n.platform}
              </text>
              {active && <circle cx={NODE_W - 12} cy={12} r={4} fill="hsl(0 72% 58%)" />}
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap gap-3 px-1 text-xs text-muted-foreground">
        {COLS.map((k) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: KIND_COLOR[k] }} />
            {COL_LABEL[k]}
          </span>
        ))}
        <span className={cn("flex items-center gap-1.5", highlight && highlight.length > 1 ? "" : "opacity-40")}>
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: "hsl(0 72% 58%)" }} />
          Risk path
        </span>
      </div>
    </div>
  );
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "\u2026" : s;
}
