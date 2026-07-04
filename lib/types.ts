export type NodeKind =
  | "source_table"
  | "feature_table"
  | "model_version"
  | "deployment"
  | "dashboard";

export type Severity = "high" | "medium" | "low";

export interface Column {
  name: string;
  type: string;
  // urn of the upstream column this one derives from (column-level lineage)
  derivedFrom?: string;
  // true when this column carries the prediction label / target
  isLabel?: boolean;
}

export interface LineageNode {
  urn: string;
  name: string;
  kind: NodeKind;
  platform: string;
  owner: string;
  ownerTeam: string;
  description: string;
  // ISO timestamp of the last successful refresh (data assets only)
  lastRefreshed?: string;
  // expected refresh cadence in hours (freshness SLA)
  freshnessSlaHours?: number;
  columns?: Column[];
  tags: string[];
  // deployment-only fields
  environment?: "production" | "staging";
  traffic?: string;
}

export interface LineageEdge {
  from: string;
  to: string;
  // optional column mapping for schema-aware reasoning
  columnMap?: { fromCol: string; toCol: string }[];
}

export interface ProposedChange {
  id: string;
  kind: "column_rename" | "column_drop" | "feature_sql_change";
  targetUrn: string;
  summary: string;
  detail: string;
  // affected column on the target asset
  column?: string;
}

export interface ModelGraph {
  id: string;
  modelUrn: string;
  modelName: string;
  task: string;
  owner: string;
  ownerTeam: string;
  status: "production" | "staging" | "shadow";
  accuracy: number;
  description: string;
  labelColumn: string;
  nodes: LineageNode[];
  edges: LineageEdge[];
  proposedChange: ProposedChange;
}

export interface Finding {
  id: string;
  type: "target_leakage" | "stale_feature" | "schema_blast_radius" | "null_semantics";
  severity: Severity;
  title: string;
  // short machine reason
  summary: string;
  // plain-English explanation for a non-expert
  explanation: string;
  // ordered lineage path (node urns) that justifies the finding
  path: string[];
  // assets in the blast radius
  impacted: string[];
  owners: string[];
  suggestedTag: string;
  // what gets written back to DataHub
  writeBack: {
    tag: { urn: string; label: string };
    documentation: string;
    proposal: string;
  };
  // set once the user writes it to DataHub
  status: "open" | "written";
}

export interface AuditResult {
  modelId: string;
  generatedAt: string;
  engine: "heuristic" | "anthropic";
  findings: Finding[];
  summary: {
    high: number;
    medium: number;
    low: number;
    assetsScanned: number;
    pathsTraversed: number;
  };
}

export interface Proposal {
  id: string;
  findingId: string;
  entity: string;
  action: string;
  status: "pending_review";
  createdAt: string;
  author: string;
}
