import Link from "next/link";
import {
  ArrowRight,
  ShieldAlert,
  GitBranch,
  Clock,
  Radar,
  PenLine,
  Workflow,
  CheckCircle2,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { HeroDiagram } from "@/components/HeroDiagram";
import { Button, Card, Badge } from "@/components/ui";

const checks = [
  {
    icon: ShieldAlert,
    title: "Target leakage",
    body: "Flags features that share raw lineage with the label, so a model that looks great offline does not collapse in production.",
    tone: "danger" as const,
  },
  {
    icon: Clock,
    title: "Stale feature tables",
    body: "Catches feature groups past their freshness SLA while still feeding a live deployment. Model monitoring misses this every time.",
    tone: "warn" as const,
  },
  {
    icon: GitBranch,
    title: "Schema blast radius",
    body: "Traces a proposed column rename through column-level lineage to the exact model versions and deployments it would break.",
    tone: "accent" as const,
  },
];

const steps = [
  { icon: Radar, title: "Traverse", body: "Walk the graph from source tables through features to model versions and deployments." },
  { icon: Workflow, title: "Reason", body: "Run ML-specific risk checks over metadata, not raw data, and rank findings by severity." },
  { icon: PenLine, title: "Write back", body: "Apply tags, docs, and governed proposals so the fix and the knowledge persist in DataHub." },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 grid-bg opacity-40" />
          <div className="absolute left-1/2 top-0 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
            <div className="animate-fade-in">
              <Badge tone="primary" className="mb-5">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                Build with DataHub: The Agent Hackathon
              </Badge>
              <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
                Catch silent model-killers <span className="text-primary">before they ship</span>.
              </h1>
              <p className="mt-5 max-w-xl text-lg text-muted-foreground">
                Lineage Sentinel is an autonomous agent that walks your ML lineage in DataHub,
                reasons over the training-data-to-deployment path, and flags target leakage,
                stale features, and breaking schema changes. Then it writes findings back so the
                graph gets smarter.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/dashboard">
                  <Button size="lg">
                    Open dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/settings">
                  <Button size="lg" variant="outline">
                    Connect DataHub
                  </Button>
                </Link>
              </div>
              <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-primary" /> Runs on seeded lineage out of the box
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-primary" /> No API key required for the demo
                </span>
              </div>
            </div>

            <Card className="glow relative animate-fade-in p-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm font-semibold text-muted-foreground">End-to-end ML lineage</span>
                <Badge tone="danger">1 leakage suspect</Badge>
              </div>
              <HeroDiagram />
              <p className="mt-4 text-xs text-muted-foreground">
                The agent audits the path itself, not just the list of downstream assets.
              </p>
            </Card>
          </div>
        </section>

        {/* Checks */}
        <section className="border-t border-border bg-card/30">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <div className="mb-10 max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Most ML failures come from the data supply chain, not the model.
              </h2>
              <p className="mt-3 text-muted-foreground">
                DataHub's own research says nulls read as zeros, stale feature tables, silent schema
                changes, and target leakage cause most production ML failures - and model monitoring
                catches none of them. Lineage Sentinel targets exactly those failure modes.
              </p>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {checks.map((c) => {
                const Icon = c.icon;
                return (
                  <Card key={c.title} className="p-6 transition-colors hover:border-primary/40">
                    <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-md bg-muted">
                      <Icon className="h-5 w-5 text-primary" />
                    </span>
                    <div className="mb-2 flex items-center gap-2">
                      <h3 className="font-semibold">{c.title}</h3>
                      <Badge tone={c.tone}>check</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{c.body}</p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="mb-10 flex items-end justify-between">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Read context, act, write it back</h2>
            <Link href="/dashboard" className="hidden text-sm font-medium text-primary hover:underline sm:inline">
              Try the audit
            </Link>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {steps.map((s, i) => {
              const Icon = s.icon;
              return (
                <Card key={s.title} className="relative p-6">
                  <span className="absolute right-5 top-5 text-4xl font-bold text-muted/40">{i + 1}</span>
                  <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-md bg-primary/15 ring-1 ring-primary/30">
                    <Icon className="h-5 w-5 text-primary" />
                  </span>
                  <h3 className="mb-2 font-semibold">{s.title}</h3>
                  <p className="text-sm text-muted-foreground">{s.body}</p>
                </Card>
              );
            })}
          </div>

          <Card className="mt-10 flex flex-col items-start justify-between gap-6 p-8 md:flex-row md:items-center">
            <div>
              <h3 className="text-xl font-semibold">See a 30-second audit</h3>
              <p className="mt-1 max-w-xl text-sm text-muted-foreground">
                Open the dashboard, pick the production churn model, and run the agent. It returns a
                ranked risk list with plain-English explanations and the exact lineage path behind each one.
              </p>
            </div>
            <Link href="/dashboard">
              <Button size="lg">
                Run an audit
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </Card>
        </section>
      </main>

      <Footer />
    </div>
  );
}
