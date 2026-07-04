import type { ModelGraph } from "./types";

// Column urn helper: DataHub-style field reference under a dataset urn.
export function col(nodeUrn: string, name: string): string {
  return `${nodeUrn}::${name}`;
}

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 24 * 3600 * 1000).toISOString();
}
function hoursAgo(n: number): string {
  return new Date(Date.now() - n * 3600 * 1000).toISOString();
}

// ---------------------------------------------------------------------------
// Model 1: Customer churn predictor (the hero demo model)
// Encodes three real ML failure modes into the lineage metadata:
//  - target leakage: a feature derived from the same raw column as the label
//  - stale feature:  a feature table well past its freshness SLA
//  - schema change:  an upstream rename that lands on a consumed column
// ---------------------------------------------------------------------------

const CHURN = "urn:li:mlModel:(churn_predictor,PROD)";
const SUBS = "urn:li:dataset:(warehouse.subscriptions,snowflake,PROD)";
const EVENTS = "urn:li:dataset:(warehouse.events,snowflake,PROD)";
const BILLING = "urn:li:dataset:(warehouse.billing,snowflake,PROD)";
const F_ACT = "urn:li:dataset:(features.customer_activity,feast,PROD)";
const F_USAGE = "urn:li:dataset:(features.usage_rollup,feast,PROD)";
const F_BILL = "urn:li:dataset:(features.billing_signals,feast,PROD)";
const MV3 = "urn:li:mlModelVersion:(churn_predictor,v3,PROD)";
const MV4 = "urn:li:mlModelVersion:(churn_predictor,v4,STAGING)";
const DEPLOY = "urn:li:dataProcessInstance:(churn-scoring-service,PROD)";
const DASH = "urn:li:dashboard:(exec.retention_dashboard,looker)";

const churn: ModelGraph = {
  id: "churn-predictor",
  modelUrn: CHURN,
  modelName: "churn_predictor",
  task: "Binary classification - 30-day subscription churn",
  owner: "Priya Nair",
  ownerTeam: "ML Platform",
  status: "production",
  accuracy: 0.91,
  description:
    "Scores every active subscriber nightly for 30-day churn risk. Feeds the retention team's outreach queue and the exec retention dashboard.",
  labelColumn: "is_churned",
  proposedChange: {
    id: "pr-4821",
    kind: "column_rename",
    targetUrn: EVENTS,
    column: "plan_type",
    summary: "Rename events.plan_type -> plan_tier (PR #4821)",
    detail:
      "A data engineer renamed plan_type to plan_tier in warehouse.events to match the new billing taxonomy. The column feeds the plan_encoding feature that two model versions consume.",
  },
  nodes: [
    {
      urn: SUBS,
      name: "warehouse.subscriptions",
      kind: "source_table",
      platform: "Snowflake",
      owner: "Marco Diaz",
      ownerTeam: "Data Engineering",
      description: "Raw subscription state, one row per subscriber with lifecycle timestamps.",
      lastRefreshed: hoursAgo(3),
      freshnessSlaHours: 24,
      tags: ["source", "pii"],
      columns: [
        { name: "customer_id", type: "string" },
        { name: "cancellation_date", type: "timestamp" },
        { name: "is_churned", type: "boolean", isLabel: true, derivedFrom: col(SUBS, "cancellation_date") },
        { name: "signup_date", type: "timestamp" },
      ],
    },
    {
      urn: EVENTS,
      name: "warehouse.events",
      kind: "source_table",
      platform: "Snowflake",
      owner: "Marco Diaz",
      ownerTeam: "Data Engineering",
      description: "Clickstream and product events, appended continuously.",
      lastRefreshed: hoursAgo(1),
      freshnessSlaHours: 6,
      tags: ["source"],
      columns: [
        { name: "customer_id", type: "string" },
        { name: "event_type", type: "string" },
        { name: "plan_type", type: "string" },
        { name: "session_count_7d", type: "int" },
      ],
    },
    {
      urn: BILLING,
      name: "warehouse.billing",
      kind: "source_table",
      platform: "Snowflake",
      owner: "Dana Wu",
      ownerTeam: "Finance Data",
      description: "Invoices and payment outcomes per subscriber.",
      lastRefreshed: hoursAgo(5),
      freshnessSlaHours: 24,
      tags: ["source", "pii"],
      columns: [
        { name: "customer_id", type: "string" },
        { name: "failed_payments_30d", type: "int" },
        { name: "mrr", type: "float" },
      ],
    },
    {
      urn: F_ACT,
      name: "features.customer_activity",
      kind: "feature_table",
      platform: "Feast",
      owner: "Priya Nair",
      ownerTeam: "ML Platform",
      description: "Activity and plan features materialized nightly for the churn model.",
      lastRefreshed: hoursAgo(6),
      freshnessSlaHours: 24,
      tags: ["feature-group"],
      columns: [
        { name: "customer_id", type: "string" },
        {
          name: "days_since_cancellation",
          type: "int",
          derivedFrom: col(SUBS, "cancellation_date"),
        },
        { name: "plan_encoding", type: "int", derivedFrom: col(EVENTS, "plan_type") },
        { name: "sessions_7d", type: "int", derivedFrom: col(EVENTS, "session_count_7d") },
      ],
    },
    {
      urn: F_USAGE,
      name: "features.usage_rollup",
      kind: "feature_table",
      platform: "Feast",
      owner: "Sam Okoro",
      ownerTeam: "ML Platform",
      description: "Rolling usage aggregates. Materialization job has been failing silently.",
      lastRefreshed: daysAgo(9),
      freshnessSlaHours: 24,
      tags: ["feature-group"],
      columns: [
        { name: "customer_id", type: "string" },
        { name: "usage_trend_30d", type: "float", derivedFrom: col(EVENTS, "session_count_7d") },
      ],
    },
    {
      urn: F_BILL,
      name: "features.billing_signals",
      kind: "feature_table",
      platform: "Feast",
      owner: "Dana Wu",
      ownerTeam: "Finance Data",
      description: "Payment-risk features for churn scoring.",
      lastRefreshed: hoursAgo(7),
      freshnessSlaHours: 24,
      tags: ["feature-group"],
      columns: [
        { name: "customer_id", type: "string" },
        { name: "failed_payments_30d", type: "int", derivedFrom: col(BILLING, "failed_payments_30d") },
        { name: "mrr", type: "float", derivedFrom: col(BILLING, "mrr") },
      ],
    },
    {
      urn: MV3,
      name: "churn_predictor:v3",
      kind: "model_version",
      platform: "MLflow",
      owner: "Priya Nair",
      ownerTeam: "ML Platform",
      description: "Live production version scoring the full subscriber base.",
      tags: ["champion"],
      columns: [
        { name: "days_since_cancellation", type: "int", derivedFrom: col(F_ACT, "days_since_cancellation") },
        { name: "plan_encoding", type: "int", derivedFrom: col(F_ACT, "plan_encoding") },
        { name: "sessions_7d", type: "int", derivedFrom: col(F_ACT, "sessions_7d") },
        { name: "failed_payments_30d", type: "int", derivedFrom: col(F_BILL, "failed_payments_30d") },
        { name: "usage_trend_30d", type: "float", derivedFrom: col(F_USAGE, "usage_trend_30d") },
      ],
    },
    {
      urn: MV4,
      name: "churn_predictor:v4",
      kind: "model_version",
      platform: "MLflow",
      owner: "Priya Nair",
      ownerTeam: "ML Platform",
      description: "Staging candidate under evaluation, same feature contract as v3.",
      tags: ["challenger"],
      columns: [
        { name: "plan_encoding", type: "int", derivedFrom: col(F_ACT, "plan_encoding") },
        { name: "sessions_7d", type: "int", derivedFrom: col(F_ACT, "sessions_7d") },
        { name: "failed_payments_30d", type: "int", derivedFrom: col(F_BILL, "failed_payments_30d") },
      ],
    },
    {
      urn: DEPLOY,
      name: "churn-scoring-service",
      kind: "deployment",
      platform: "Kubernetes",
      owner: "Priya Nair",
      ownerTeam: "ML Platform",
      description: "Batch scoring service that writes churn scores to the outreach queue.",
      environment: "production",
      traffic: "2.1M subscribers / night",
      tags: ["prod-service"],
    },
    {
      urn: DASH,
      name: "exec.retention_dashboard",
      kind: "dashboard",
      platform: "Looker",
      owner: "Ravi Shah",
      ownerTeam: "Retention",
      description: "Executive view of predicted churn and outreach outcomes.",
      tags: ["exec"],
    },
  ],
  edges: [
    { from: SUBS, to: F_ACT, columnMap: [{ fromCol: "cancellation_date", toCol: "days_since_cancellation" }] },
    { from: EVENTS, to: F_ACT, columnMap: [{ fromCol: "plan_type", toCol: "plan_encoding" }, { fromCol: "session_count_7d", toCol: "sessions_7d" }] },
    { from: EVENTS, to: F_USAGE, columnMap: [{ fromCol: "session_count_7d", toCol: "usage_trend_30d" }] },
    { from: BILLING, to: F_BILL, columnMap: [{ fromCol: "failed_payments_30d", toCol: "failed_payments_30d" }, { fromCol: "mrr", toCol: "mrr" }] },
    { from: F_ACT, to: MV3 },
    { from: F_USAGE, to: MV3 },
    { from: F_BILL, to: MV3 },
    { from: F_ACT, to: MV4 },
    { from: F_BILL, to: MV4 },
    { from: MV3, to: DEPLOY },
    { from: DEPLOY, to: DASH },
  ],
};

// ---------------------------------------------------------------------------
// Model 2: Fraud scoring (second model, lighter risk profile for contrast)
// ---------------------------------------------------------------------------

const FRAUD = "urn:li:mlModel:(fraud_scorer,PROD)";
const TX = "urn:li:dataset:(warehouse.transactions,snowflake,PROD)";
const DEV = "urn:li:dataset:(warehouse.device_signals,snowflake,PROD)";
const F_TX = "urn:li:dataset:(features.txn_velocity,feast,PROD)";
const F_DEV = "urn:li:dataset:(features.device_risk,feast,PROD)";
const FMV = "urn:li:mlModelVersion:(fraud_scorer,v7,PROD)";
const FDEPLOY = "urn:li:dataProcessInstance:(fraud-gateway,PROD)";

const fraud: ModelGraph = {
  id: "fraud-scorer",
  modelUrn: FRAUD,
  modelName: "fraud_scorer",
  task: "Real-time transaction fraud scoring",
  owner: "Lena Fischer",
  ownerTeam: "Risk ML",
  status: "production",
  accuracy: 0.97,
  description:
    "Scores card transactions inline at the payment gateway. Latency-sensitive, backed by streaming features.",
  labelColumn: "is_fraud",
  proposedChange: {
    id: "pr-5510",
    kind: "feature_sql_change",
    targetUrn: F_TX,
    column: "velocity_1m",
    summary: "Change txn_velocity window 1m -> 5m (PR #5510)",
    detail:
      "Widening the velocity window changes the semantics of a live streaming feature the production model consumes.",
  },
  nodes: [
    {
      urn: TX,
      name: "warehouse.transactions",
      kind: "source_table",
      platform: "Snowflake",
      owner: "Omar Said",
      ownerTeam: "Data Engineering",
      description: "Card transactions stream landed to the warehouse.",
      lastRefreshed: hoursAgo(1),
      freshnessSlaHours: 2,
      tags: ["source", "pii"],
      columns: [
        { name: "txn_id", type: "string" },
        { name: "amount", type: "float" },
        { name: "is_fraud", type: "boolean", isLabel: true },
        { name: "merchant_id", type: "string" },
      ],
    },
    {
      urn: DEV,
      name: "warehouse.device_signals",
      kind: "source_table",
      platform: "Snowflake",
      owner: "Omar Said",
      ownerTeam: "Data Engineering",
      description: "Device fingerprints and risk signals.",
      lastRefreshed: hoursAgo(2),
      freshnessSlaHours: 6,
      tags: ["source"],
      columns: [
        { name: "device_id", type: "string" },
        { name: "risk_score", type: "float" },
      ],
    },
    {
      urn: F_TX,
      name: "features.txn_velocity",
      kind: "feature_table",
      platform: "Feast",
      owner: "Lena Fischer",
      ownerTeam: "Risk ML",
      description: "Streaming velocity features per card.",
      lastRefreshed: hoursAgo(1),
      freshnessSlaHours: 2,
      tags: ["feature-group", "streaming"],
      columns: [
        { name: "card_id", type: "string" },
        { name: "velocity_1m", type: "float", derivedFrom: col(TX, "amount") },
      ],
    },
    {
      urn: F_DEV,
      name: "features.device_risk",
      kind: "feature_table",
      platform: "Feast",
      owner: "Lena Fischer",
      ownerTeam: "Risk ML",
      description: "Device risk features.",
      lastRefreshed: hoursAgo(3),
      freshnessSlaHours: 12,
      tags: ["feature-group"],
      columns: [
        { name: "device_id", type: "string" },
        { name: "device_risk", type: "float", derivedFrom: col(DEV, "risk_score") },
      ],
    },
    {
      urn: FMV,
      name: "fraud_scorer:v7",
      kind: "model_version",
      platform: "MLflow",
      owner: "Lena Fischer",
      ownerTeam: "Risk ML",
      description: "Live production fraud model.",
      tags: ["champion"],
      columns: [
        { name: "velocity_1m", type: "float", derivedFrom: col(F_TX, "velocity_1m") },
        { name: "device_risk", type: "float", derivedFrom: col(F_DEV, "device_risk") },
      ],
    },
    {
      urn: FDEPLOY,
      name: "fraud-gateway",
      kind: "deployment",
      platform: "Kubernetes",
      owner: "Lena Fischer",
      ownerTeam: "Risk ML",
      description: "Inline scoring at the payment gateway.",
      environment: "production",
      traffic: "9.4k txn / sec peak",
      tags: ["prod-service"],
    },
  ],
  edges: [
    { from: TX, to: F_TX, columnMap: [{ fromCol: "amount", toCol: "velocity_1m" }] },
    { from: DEV, to: F_DEV, columnMap: [{ fromCol: "risk_score", toCol: "device_risk" }] },
    { from: F_TX, to: FMV },
    { from: F_DEV, to: FMV },
    { from: FMV, to: FDEPLOY },
  ],
};

export const MODELS: ModelGraph[] = [churn, fraud];

export function getModel(id: string): ModelGraph | undefined {
  return MODELS.find((m) => m.id === id);
}
