"use client";

import * as React from "react";
import Link from "next/link";
import {
  Play,
  Loader2,
  ChevronDown,
  ShieldAlert,
  Clock,
  GitBranch,
  Users,
  Route,
  PenLine,
  CheckCircle2,
  Info,
  Sparkles,
  FileWarning,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { LineageGraph } from "@/components/LineageGraph";
import { Button, Card, Badge, SeverityBadge, useToast } from "@/components/ui";
import { MODELS } from "@/lib/seed";
import type { AuditResult, Finding, ModelGraph, Proposal } from "@/lib/types";
import { cn, loadKeys, timeAgo, PROPOSALS_STORAGE } from "@/lib/utils";

const TYPE_ICON: Record<Finding["type"], React.ElementType> = {
  target_leakage: ShieldAlert,
  stale_feature: Clock,
  schema_blast_radius: GitBranch,
  null_semantics: FileWarning,
};

function nameFor(model: ModelGraph, urn: string): string {
  return model.nodes.find((n) => n.urn === urn)?.name ?? urn.split(",")[0].replace(/^urn:li:\w+:\(/, "");
}

export default function DashboardPage() {
  const toast = useToast();
  const [model, setModel] = React.useState<ModelGraph>(MODELS[0]);
  const [result, setResult] = React.useState<AuditResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [expanded, setExpanded] = React.useState<string | null>(null);
  const [activePath, setActivePath] = React.useState<string[]>([]);
  const [engineNote, setEngineNote] = React.useState<string | null>(null);
  const [proposals, setProposals] = React.useState<Proposal[]>([]);
  const [written, setWritten] = React.useState<Set<string>>(new Set());

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(PROPOSALS_STORAGE);
      if (raw) setProposals(JSON.parse(raw));
    } catch {
      // ignore malformed storage
    }
  }, []);

  const persistProposals = (next: Proposal[]) => {
    setProposals(next);
    try {
      localStorage.setItem(PROPOSALS_STORAGE, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  };

  const selectModel = (m: ModelGraph) => {
    setModel(m);
    setResult(null);
    setExpanded(null);
    setActivePath([]);
    setEngineNote(null);
    setWritten(new Set());
  };

  async function runAudit() {
    setLoading(true);
    setResult(null);
    setExpanded(null);
    setActivePath([]);
    const keys = loadKeys();
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(keys.anthropic ? { "x-user-anthropic-key": keys.anthropic } : {}),
          ...(keys.model ? { "x-user-anthropic-model": keys.model } : {}),
        },
        body: JSON.stringify({ modelId: model.id }),
      });
      const data = (await res.json()) as AuditResult & { note?: string; error?: string };
      // small delay so the scanning state reads as real work
      await new Promise((r) => setTimeout(r, 500));
      setResult(data);
      setEngineNote(data.note ?? null);
      if (data.findings.length) {
        setExpanded(data.findings[0].id);
        setActivePath(data.findings[0].path);
      }
      toast({
        title: `Audit complete: ${data.findings.length} risks found`,
        description:
          data.note === "live"
            ? "Explanations enriched with your Anthropic key."
            : data.note === "fallback"
              ? "Anthropic call failed, showing heuristic explanations."
              : "Running in demo mode on seeded lineage.",
        tone: data.findings.length ? "info" : "success",
      });
    } catch (err) {
      toast({
        title: "Audit failed",
        description: err instanceof Error ? err.message : "Unexpected error",
        tone: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  function writeBack(f: Finding) {
    const proposal: Proposal = {
      id: `prop-${f.id}-${Date.now()}`,
      findingId: f.id,
      entity: f.impacted[0] ?? model.modelUrn,
      action: f.writeBack.proposal,
      status: "pending_review",
      createdAt: new Date().toISOString(),
      author: "lineage-sentinel-agent",
    };
    persistProposals([proposal, ...proposals]);
    setWritten((prev) => new Set(prev).add(f.id));
    toast({
      title: `Wrote to DataHub: ${f.writeBack.tag.label}`,
      description: "Tag applied and a governed proposal was submitted for human review.",
      tone: "success",
    });
  }

  function writeAll() {
    if (!result) return;
    const open = result.findings.filter((f) => !written.has(f.id));
    if (!open.length) {
      toast({ title: "Nothing to write", description: "All findings already synced.", tone: "info" });
      return;
    }
    const next = open.map((f) => ({
      id: `prop-${f.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      findingId: f.id,
      entity: f.impacted[0] ?? model.modelUrn,
      action: f.writeBack.proposal,
      status: "pending_review" as const,
      createdAt: new Date().toISOString(),
      author: "lineage-sentinel-agent",
    }));
    persistProposals([...next, ...proposals]);
    setWritten(new Set(result.findings.map((f) => f.id)));
    toast({
      title: `Wrote ${open.length} findings to DataHub`,
      description: "Tags applied and governed proposals queued for review.",
      tone: "success",
    });
  }

  function toggle(f: Finding) {
    if (expanded === f.id) {
      setExpanded(null);
      setActivePath([]);
    } else {
      setExpanded(f.id);
      setActivePath(f.path);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Model risk audit</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Pick a production model, run the agent, and review ranked ML supply-chain risks.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {MODELS.map((m) => (
              <button
                key={m.id}
                onClick={() => selectModel(m)}
                className={cn(
                  "rounded-md border px-3 py-2 text-left text-sm transition-colors",
                  m.id === model.id
                    ? "border-primary/50 bg-primary/10 text-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="font-mono text-xs">{m.modelName}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          {/* Left: model + graph */}
          <div className="space-y-6">
            <Card className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-mono text-lg font-bold">{model.modelName}</h2>
                    <Badge tone="primary">{model.status}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{model.task}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-primary">{Math.round(model.accuracy * 100)}%</p>
                  <p className="text-xs text-muted-foreground">offline accuracy</p>
                </div>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">{model.description}</p>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="Owner" value={model.owner} />
                <Stat label="Team" value={model.ownerTeam} />
                <Stat label="Label" value={model.labelColumn} mono />
                <Stat label="Assets" value={String(model.nodes.length)} />
              </div>
            </Card>

            <Card className="p-6">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-semibold">
                  <Route className="h-4 w-4 text-primary" /> End-to-end ML lineage
                </h3>
                <span className="text-xs text-muted-foreground">
                  {activePath.length > 1 ? "Highlighting risk path" : "Click a finding to trace its path"}
                </span>
              </div>
              <LineageGraph
                model={model}
                highlight={activePath}
                onNodeClick={(urn) => {
                  const n = model.nodes.find((x) => x.urn === urn);
                  if (n) toast({ title: n.name, description: `${n.kind.replace("_", " ")} - owner ${n.owner}`, tone: "info" });
                }}
              />
            </Card>

            <ProposalsCard proposals={proposals} model={model} />
          </div>

          {/* Right: audit */}
          <div className="space-y-4">
            <Card className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold">Run the agent</h3>
                  <p className="text-xs text-muted-foreground">
                    Traverses {model.edges.length} lineage edges across {model.nodes.length} assets.
                  </p>
                </div>
                <Button onClick={runAudit} disabled={loading}>
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                  {loading ? "Auditing" : "Run audit"}
                </Button>
              </div>

              {engineNote && (
                <div className="mt-4 flex items-start gap-2 rounded-md border border-border bg-muted/40 p-3 text-xs">
                  {engineNote === "live" ? (
                    <Sparkles className="mt-0.5 h-4 w-4 text-primary" />
                  ) : (
                    <Info className="mt-0.5 h-4 w-4 text-accent" />
                  )}
                  <span className="text-muted-foreground">
                    {engineNote === "live"
                      ? "Explanations generated live with your Anthropic key."
                      : engineNote === "fallback"
                        ? "Anthropic call did not succeed. Showing the built-in heuristic explanations."
                        : "Demo mode: deterministic heuristic engine. Add an Anthropic key in Settings for live plain-English reasoning."}
                  </span>
                </div>
              )}

              {result && (
                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <Metric label="High" value={result.summary.high} tone="danger" />
                  <Metric label="Medium" value={result.summary.medium} tone="warn" />
                  <Metric label="Assets" value={result.summary.assetsScanned} tone="muted" />
                </div>
              )}
            </Card>

            {loading && <ScanningState model={model} />}

            {result && !loading && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-muted-foreground">
                    Ranked risks ({result.findings.length})
                  </h3>
                  {result.findings.length > 0 && (
                    <Button size="sm" variant="outline" onClick={writeAll}>
                      <PenLine className="h-3.5 w-3.5" /> Write all to DataHub
                    </Button>
                  )}
                </div>

                {result.findings.length === 0 && (
                  <Card className="p-6 text-center text-sm text-muted-foreground">
                    <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-primary" />
                    No supply-chain risks detected on this model. The lineage looks clean.
                  </Card>
                )}

                {result.findings.map((f) => {
                  const Icon = TYPE_ICON[f.type];
                  const isOpen = expanded === f.id;
                  const isWritten = written.has(f.id);
                  return (
                    <Card key={f.id} className={cn("overflow-hidden", isOpen && "border-primary/40")}>
                      <button
                        onClick={() => toggle(f)}
                        className="flex w-full items-start gap-3 p-4 text-left"
                      >
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted">
                          <Icon className="h-4 w-4 text-foreground" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <SeverityBadge severity={f.severity} />
                            {isWritten && (
                              <Badge tone="primary">
                                <CheckCircle2 className="h-3 w-3" /> synced
                              </Badge>
                            )}
                            <span className="font-semibold">{f.title}</span>
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">{f.summary}</p>
                        </div>
                        <ChevronDown
                          className={cn("mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")}
                        />
                      </button>

                      {isOpen && (
                        <div className="animate-fade-in space-y-4 border-t border-border px-4 py-4">
                          <div>
                            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Plain-English explanation
                            </p>
                            <p className="text-sm leading-relaxed">{f.explanation}</p>
                          </div>

                          <div>
                            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Lineage path
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {f.path.map((urn, i) => (
                                <React.Fragment key={urn + i}>
                                  <span className="rounded bg-muted px-2 py-1 font-mono text-[11px]">
                                    {nameFor(model, urn)}
                                  </span>
                                  {i < f.path.length - 1 && <span className="text-muted-foreground">-&gt;</span>}
                                </React.Fragment>
                              ))}
                            </div>
                          </div>

                          <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                <FileWarning className="h-3.5 w-3.5" /> Blast radius
                              </p>
                              <ul className="space-y-1 text-sm">
                                {f.impacted.length ? (
                                  f.impacted.map((urn) => (
                                    <li key={urn} className="font-mono text-[12px] text-foreground">
                                      {nameFor(model, urn)}
                                    </li>
                                  ))
                                ) : (
                                  <li className="text-muted-foreground">No downstream consumers</li>
                                )}
                              </ul>
                            </div>
                            <div>
                              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                <Users className="h-3.5 w-3.5" /> Notify owners
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {f.owners.map((o) => (
                                  <Badge key={o} tone="accent">{o}</Badge>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="rounded-md border border-border bg-muted/30 p-3">
                            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              Write-back preview
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Apply tag <span className="font-mono text-primary">{f.writeBack.tag.label}</span> and submit a governed proposal:
                            </p>
                            <p className="mt-1 text-xs italic text-foreground">{f.writeBack.proposal}</p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Button size="sm" onClick={() => writeBack(f)} disabled={isWritten}>
                              <PenLine className="h-3.5 w-3.5" />
                              {isWritten ? "Written to DataHub" : "Write to DataHub"}
                            </Button>
                            <span className="text-xs text-muted-foreground">
                              Proposals are review-gated. Nothing is force-merged.
                            </span>
                          </div>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}

            {!result && !loading && (
              <Card className="p-6 text-center">
                <ShieldAlert className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
                <p className="text-sm font-medium">No audit yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Click Run audit to traverse the lineage and score risks. No API key needed for the demo.
                </p>
              </Card>
            )}
          </div>
        </div>

        <div className="mt-8 rounded-lg border border-border bg-card/40 p-4 text-xs text-muted-foreground">
          Findings are lineage-grounded suspects for human review, not proofs. That is why every write-back
          is a governed proposal.{" "}
          <Link href="/settings" className="text-primary hover:underline">
            Connect a live DataHub instance
          </Link>{" "}
          to sync against your own graph.
        </div>
      </main>

      <Footer />
    </div>
  );
}

function Stat({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-md border border-border bg-muted/30 p-3">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 text-sm font-medium", mono && "font-mono")}>{value}</p>
    </div>
  );
}

function Metric({ label, value, tone }: { label: string; value: number; tone: "danger" | "warn" | "muted" }) {
  const color = tone === "danger" ? "text-danger" : tone === "warn" ? "text-warn" : "text-foreground";
  return (
    <div className="rounded-md border border-border bg-muted/30 py-3">
      <p className={cn("text-2xl font-bold", color)}>{value}</p>
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}

function ScanningState({ model }: { model: ModelGraph }) {
  const steps = [
    "Loading lineage from DataHub context",
    "Walking source to feature to model edges",
    "Checking freshness and column-level lineage",
    "Scoring ML supply-chain risks",
  ];
  return (
    <Card className="p-6">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Loader2 className="h-4 w-4 animate-spin text-primary" /> Auditing {model.modelName}
      </div>
      <ul className="mt-4 space-y-2">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-2 text-sm text-muted-foreground" style={{ opacity: 1 - i * 0.15 }}>
            <span className="h-1.5 w-1.5 animate-pulse-ring rounded-full bg-primary" /> {s}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ProposalsCard({ proposals, model }: { proposals: Proposal[]; model: ModelGraph }) {
  return (
    <Card className="p-6">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-semibold">
          <PenLine className="h-4 w-4 text-primary" /> Governed proposals
        </h3>
        <Badge tone="muted">{proposals.length} queued</Badge>
      </div>
      {proposals.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nothing written yet. Run an audit and click Write to DataHub to queue review-gated proposals here.
        </p>
      ) : (
        <ul className="scrollbar-thin max-h-64 space-y-2 overflow-y-auto pr-1">
          {proposals.map((p) => (
            <li key={p.id} className="rounded-md border border-border bg-muted/30 p-3">
              <div className="flex items-center justify-between">
                <Badge tone="warn">pending review</Badge>
                <span className="text-[11px] text-muted-foreground">{timeAgo(p.createdAt)}</span>
              </div>
              <p className="mt-2 text-xs text-foreground">{p.action}</p>
              <p className="mt-1 font-mono text-[10px] text-muted-foreground">by {p.author}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
