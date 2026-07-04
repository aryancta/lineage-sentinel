# Check heuristics

These are the same heuristics the Lineage Sentinel app uses. They reason over metadata
only, so every finding is a suspect for human review rather than a proof.

## target_leakage (HIGH)
A feature is a leakage suspect when it shares a raw upstream source with the label column,
or when its name or transform references the label. Example: an `is_churned_30d` aggregate
built from the same events table that defines the churn label. Leakage inflates offline
accuracy and collapses in production.

Signal: overlap between `upstream_sources(feature)` and `upstream_sources(label_column)`.

## stale_feature (HIGH or MEDIUM)
A feature table is stale when its last successful refresh is older than its freshness SLA
while it still feeds a live deployment. Severity is HIGH when the gap is more than 2x the
SLA, MEDIUM otherwise. Stale features make a live model score on old-world data.

Signal: `now - last_refresh > freshness_sla` AND a downstream deployment is `live`.

## schema_blast_radius (HIGH or MEDIUM)
An upstream column change (rename or drop) is breaking when column-level lineage maps that
column into a feature the model actually consumes. The blast radius is the set of model
versions, deployments, and dashboards downstream of the affected feature. Severity is HIGH
when a live deployment is in the radius, MEDIUM when only offline versions are.

Signal: `changed_column in column_lineage(consumed_feature)`.
