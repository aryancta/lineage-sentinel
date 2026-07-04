import type { AuditResult, Finding, LineageNode, ModelGraph } from "./types";
import { col } from "./seed";

function nodeMap(model: ModelGraph): Map<string, LineageNode> {
  return new Map(model.nodes.map((n) => [n.urn, n]));
}

function shortName(urn: string, map: Map<string, LineageNode>): string {
  return map.get(urn)?.name ?? urn;
}

// Walk downstream edges from a node and collect every reachable node urn.
function downstream(model: ModelGraph, startUrn: string): Set<string> {
  const out = new Set<string>();
  const stack = [startUrn];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const e of model.edges) {
      if (e.from === cur && !out.has(e.to)) {
        out.add(e.to);
        stack.push(e.to);
      }
    }
  }
  return out;
}

function labelRoots(model: ModelGraph): Set<string> {
  // Raw upstream columns the label is computed from (leakage of these into a
  // feature means the model can see the answer at training time).
  const roots = new Set<string>();
  for (const node of model.nodes) {
    for (const c of node.columns ?? []) {
      if (c.isLabel) {
        roots.add(col(node.urn, c.name)); // the label column itself
        if (c.derivedFrom) roots.add(c.derivedFrom);
      }
    }
  }
  return roots;
}

// --- Check 1: target leakage -------------------------------------------------
function checkLeakage(model: ModelGraph, map: Map<string, LineageNode>): Finding[] {
  const roots = labelRoots(model);
  const findings: Finding[] = [];
  const featureNodes = model.nodes.filter((n) => n.kind === "feature_table");
  for (const fn of featureNodes) {
    for (const c of fn.columns ?? []) {
      if (c.derivedFrom && roots.has(c.derivedFrom)) {
        const consumers = model.nodes.filter(
          (n) =>
            (n.kind === "model_version" || n.kind === "deployment") &&
            (n.columns ?? []).some((mc) => mc.derivedFrom === col(fn.urn, c.name)),
        );
        const impacted = consumers.map((n) => n.urn);
        const sourceUrn = c.derivedFrom.split("::")[0];
        findings.push({
          id: `leakage-${fn.name}-${c.name}`,
          type: "target_leakage",
          severity: "high",
          title: `Target leakage suspect: ${c.name}`,
          summary: `${fn.name}.${c.name} shares a raw lineage source with the label ${model.labelColumn}.`,
          explanation:
            `The feature ${c.name} in ${fn.name} traces back to the same raw column that the ` +
            `training label ${model.labelColumn} is computed from. At training time the model can ` +
            `effectively see the outcome, so offline accuracy looks great and live performance collapses. ` +
            `Treat this as a leakage suspect and have an ML engineer confirm whether the feature is ` +
            `available before the prediction moment.`,
          path: [sourceUrn, fn.urn, ...(impacted.length ? [impacted[0]] : [])],
          impacted,
          owners: Array.from(new Set([fn.owner, ...consumers.map((c2) => c2.owner)])),
          suggestedTag: "leakage-suspect",
          writeBack: {
            tag: { urn: `urn:li:tag:leakage-suspect`, label: "leakage-suspect" },
            documentation:
              `Lineage Sentinel flagged ${fn.name}.${c.name} as a target-leakage suspect for ` +
              `${model.modelName}. It shares raw lineage with the label ${model.labelColumn}. ` +
              `Confirm point-in-time availability before the next training run.`,
            proposal: `Add tag leakage-suspect to ${col(fn.urn, c.name)} and request owner review.`,
          },
          status: "open",
        });
      }
    }
  }
  return findings;
}

// --- Check 2: stale feature feeding a live model -----------------------------
function checkStale(model: ModelGraph, map: Map<string, LineageNode>): Finding[] {
  const findings: Finding[] = [];
  for (const fn of model.nodes) {
    if (fn.kind !== "feature_table" || !fn.lastRefreshed || !fn.freshnessSlaHours) continue;
    const ageHours = (Date.now() - new Date(fn.lastRefreshed).getTime()) / 3600000;
    if (ageHours <= fn.freshnessSlaHours) continue;
    const reach = downstream(model, fn.urn);
    const liveDeploys = model.nodes.filter(
      (n) => n.kind === "deployment" && n.environment === "production" && reach.has(n.urn),
    );
    if (!liveDeploys.length) continue;
    const impacted = Array.from(reach).filter((u) => {
      const k = map.get(u)?.kind;
      return k === "model_version" || k === "deployment";
    });
    const overdueBy = Math.round(ageHours - fn.freshnessSlaHours);
    findings.push({
      id: `stale-${fn.name}`,
      type: "stale_feature",
      severity: "high",
      title: `Stale feature feeding production: ${fn.name}`,
      summary: `${fn.name} is ${Math.round(ageHours)}h old against a ${fn.freshnessSlaHours}h SLA.`,
      explanation:
        `${fn.name} has not refreshed in ${Math.round(ageHours)} hours, which is ${overdueBy} hours past ` +
        `its ${fn.freshnessSlaHours} hour freshness SLA, yet it still feeds the live ` +
        `${liveDeploys.map((d) => d.name).join(", ")} deployment. The model keeps scoring on frozen ` +
        `feature values, so predictions drift quietly without any model change. Model monitoring will ` +
        `not catch this because the model itself is fine; the data behind it went stale.`,
      path: [fn.urn, ...impacted],
      impacted,
      owners: Array.from(new Set([fn.owner, ...liveDeploys.map((d) => d.owner)])),
      suggestedTag: "stale-feature",
      writeBack: {
        tag: { urn: `urn:li:tag:stale-feature`, label: "stale-feature" },
        documentation:
          `Lineage Sentinel flagged ${fn.name} as stale (${Math.round(ageHours)}h old, ` +
          `SLA ${fn.freshnessSlaHours}h) while feeding production. Check the materialization job.`,
        proposal: `Add tag stale-feature to ${fn.urn} and open a freshness incident for the owner.`,
      },
      status: "open",
    });
  }
  return findings;
}

// --- Check 3: schema change blast radius -------------------------------------
function checkBlastRadius(model: ModelGraph, map: Map<string, LineageNode>): Finding[] {
  const change = model.proposedChange;
  if (!change) return [];
  const findings: Finding[] = [];

  // Which feature columns derive from the changed source column?
  const changedCol = change.column ? col(change.targetUrn, change.column) : null;
  const affectedFeatures: { fnUrn: string; colName: string }[] = [];
  for (const fn of model.nodes) {
    if (fn.kind !== "feature_table") continue;
    for (const c of fn.columns ?? []) {
      if (changedCol && c.derivedFrom === changedCol) {
        affectedFeatures.push({ fnUrn: fn.urn, colName: c.name });
      }
      // feature_sql_change: the target itself is the feature table
      if (change.kind === "feature_sql_change" && fn.urn === change.targetUrn && c.name === change.column) {
        affectedFeatures.push({ fnUrn: fn.urn, colName: c.name });
      }
    }
  }
  if (!affectedFeatures.length) return [];

  // Which model versions / deployments / dashboards consume those features?
  const impactedSet = new Set<string>();
  for (const af of affectedFeatures) {
    const featureColUrn = col(af.fnUrn, af.colName);
    for (const n of model.nodes) {
      if (n.kind === "model_version" && (n.columns ?? []).some((mc) => mc.derivedFrom === featureColUrn)) {
        impactedSet.add(n.urn);
        for (const d of downstream(model, n.urn)) {
          const k = map.get(d)?.kind;
          if (k === "deployment" || k === "dashboard") impactedSet.add(d);
        }
      }
    }
  }
  const impacted = Array.from(impactedSet);
  const owners = Array.from(new Set(impacted.map((u) => map.get(u)?.owner).filter(Boolean) as string[]));
  const versions = impacted.filter((u) => map.get(u)?.kind === "model_version");
  const deployments = impacted.filter((u) => map.get(u)?.kind === "deployment");

  findings.push({
    id: `blast-${change.id}`,
    type: "schema_blast_radius",
    severity: deployments.length ? "high" : "medium",
    title: `Breaking change blast radius: ${change.summary}`,
    summary: `${change.summary} lands on ${affectedFeatures.length} consumed feature column(s).`,
    explanation:
      `${change.detail} Following column-level lineage, this change reaches ` +
      `${versions.length} model version(s) and ${deployments.length} live deployment(s). ` +
      `Merging it without a coordinated feature update will null out or corrupt those columns on the next ` +
      `training run and in serving. Notify the owners below before the PR merges.`,
    path: [change.targetUrn, ...affectedFeatures.map((a) => a.fnUrn), ...versions],
    impacted,
    owners,
    suggestedTag: "breaking-change-watch",
    writeBack: {
      tag: { urn: `urn:li:tag:breaking-change-watch`, label: "breaking-change-watch" },
      documentation:
        `Lineage Sentinel mapped the blast radius of ${change.summary}: ${impacted.length} downstream ` +
        `ML assets affected. Coordinate the rename with feature owners before merge.`,
      proposal: `Tag ${change.targetUrn} breaking-change-watch and notify ${owners.join(", ")}.`,
    },
    status: "open",
  });
  return findings;
}

const sevRank: Record<string, number> = { high: 0, medium: 1, low: 2 };

export function runAudit(model: ModelGraph, engine: "heuristic" | "anthropic" = "heuristic"): AuditResult {
  const map = nodeMap(model);
  const findings = [
    ...checkLeakage(model, map),
    ...checkStale(model, map),
    ...checkBlastRadius(model, map),
  ].sort((a, b) => sevRank[a.severity] - sevRank[b.severity]);

  const summary = {
    high: findings.filter((f) => f.severity === "high").length,
    medium: findings.filter((f) => f.severity === "medium").length,
    low: findings.filter((f) => f.severity === "low").length,
    assetsScanned: model.nodes.length,
    pathsTraversed: model.edges.length,
  };

  return {
    modelId: model.id,
    generatedAt: new Date().toISOString(),
    engine,
    findings,
    summary,
  };
}

export { shortName };
