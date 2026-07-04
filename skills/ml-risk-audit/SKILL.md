# ML Risk Audit (DataHub Skill)

A reusable DataHub Skill that runs the Lineage Sentinel ML supply-chain audit from
inside any agent that speaks the DataHub Skills registry (Claude Code, Cursor, Codex,
Gemini CLI). Point it at a model and it traverses the ML lineage graph, then reports
target leakage, stale features, and schema blast radius as governed proposals.

## When to use
Use this skill when a user asks to:
- audit a model for silent data-supply-chain risks before a training run or deploy
- check whether a proposed schema or feature change breaks a live model
- find target leakage suspects or stale feature tables feeding production

## Inputs
- `model_urn` (required): the DataHub urn of the ML model to audit.
- `proposed_change` (optional): a column rename, drop, or feature SQL change to score for blast radius.

## What it does
1. Read lineage upstream (source tables to features to model versions) and downstream
   (deployments, dashboards) via the DataHub MCP Server / Agent Context Kit.
2. Run three checks over metadata, not raw data:
   - target_leakage: a feature shares a raw lineage source with the label column.
   - stale_feature: a feature table is past its freshness SLA while feeding a live deployment.
   - schema_blast_radius: a changed column maps through column-level lineage to consumed features.
3. Rank findings by severity with a plain-English explanation and the exact lineage path.
4. Write back: apply a tag (leakage-suspect, stale-feature, breaking-change-watch),
   add documentation, and submit a review-gated proposal. Requires
   `TOOLS_IS_MUTATION_ENABLED` and a token with proposal scope. Falls back to a dry-run
   preview when write access is missing.

## Guardrails
- Findings are suspects for human review, not proofs. Never auto-merge a proposal.
- Never print or store credentials.
- Degrade to dry-run if mutation tools are disabled.

See `skill.json` for the machine-readable definition and `checks.md` for the check
heuristics this skill shares with the Lineage Sentinel app.
