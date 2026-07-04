"use client";

import * as React from "react";
import Link from "next/link";
import { KeyRound, Database, Save, Trash2, ExternalLink, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { Button, Card, Badge, useToast } from "@/components/ui";
import { loadKeys, saveKeys, StoredKeys, PROPOSALS_STORAGE } from "@/lib/utils";

export default function SettingsPage() {
  const toast = useToast();
  const [keys, setKeys] = React.useState<StoredKeys>({});
  const [show, setShow] = React.useState<{ anthropic: boolean; datahubToken: boolean }>({
    anthropic: false,
    datahubToken: false,
  });
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    setKeys(loadKeys());
    setLoaded(true);
  }, []);

  function update<K extends keyof StoredKeys>(key: K, value: string) {
    setKeys((prev) => ({ ...prev, [key]: value }));
  }

  function save() {
    saveKeys(keys);
    toast({
      title: "Settings saved",
      description: "Keys are stored in this browser only and never sent to our servers.",
      tone: "success",
    });
  }

  function clearAll() {
    setKeys({});
    saveKeys({});
    toast({ title: "Keys cleared", description: "Back to demo mode on seeded data.", tone: "info" });
  }

  function resetProposals() {
    try {
      localStorage.removeItem(PROPOSALS_STORAGE);
    } catch {
      // ignore
    }
    toast({ title: "Proposal history cleared", tone: "info" });
  }

  const hasAnthropic = Boolean(keys.anthropic);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Bring your own keys to enable live reasoning and a real DataHub connection. Everything works
            in demo mode without them.
          </p>
        </div>

        <div className="mb-6 flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <p className="text-sm text-muted-foreground">
            Keys are saved to <span className="font-mono text-foreground">localStorage</span> in your browser
            under a namespaced key. They are never written to our server, never logged, and never committed.
            Server calls forward your key only for the single request that needs it.
          </p>
        </div>

        {/* Anthropic */}
        <Card className="mb-5 p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-md bg-muted">
                <KeyRound className="h-4 w-4 text-primary" />
              </span>
              <div>
                <h2 className="font-semibold">Anthropic (Claude)</h2>
                <p className="text-xs text-muted-foreground">Powers plain-English risk explanations.</p>
              </div>
            </div>
            <Badge tone={hasAnthropic ? "primary" : "muted"}>
              {hasAnthropic ? "connected" : "demo mode"}
            </Badge>
          </div>

          <label className="mb-1.5 block text-xs font-medium text-muted-foreground">API key</label>
          <div className="flex gap-2">
            <input
              type={show.anthropic ? "text" : "password"}
              name="anthropic-key"
              value={keys.anthropic ?? ""}
              onChange={(e) => update("anthropic", e.target.value)}
              placeholder="sk-ant-..."
              className="h-10 w-full rounded-md border border-input bg-background px-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setShow((s) => ({ ...s, anthropic: !s.anthropic }))}
              aria-label="Toggle key visibility"
            >
              {show.anthropic ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          </div>

          <label className="mb-1.5 mt-4 block text-xs font-medium text-muted-foreground">
            Model (optional - swap if free credits run out)
          </label>
          <input
            type="text"
            name="anthropic-model"
            value={keys.model ?? ""}
            onChange={(e) => update("model", e.target.value)}
            placeholder="claude-3-5-sonnet-latest"
            className="h-10 w-full rounded-md border border-input bg-background px-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />

          <p className="mt-3 text-xs text-muted-foreground">
            Get a free key at{" "}
            <a
              href="https://console.anthropic.com/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              console.anthropic.com <ExternalLink className="h-3 w-3" />
            </a>
            . Leave blank to run the deterministic demo engine.
          </p>
        </Card>

        {/* DataHub */}
        <Card className="mb-5 p-6">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-muted">
              <Database className="h-4 w-4 text-accent" />
            </span>
            <div>
              <h2 className="font-semibold">DataHub instance</h2>
              <p className="text-xs text-muted-foreground">
                Point at your DataHub Core for live lineage and write-back.
              </p>
            </div>
          </div>

          <label className="mb-1.5 block text-xs font-medium text-muted-foreground">GMS / MCP server URL</label>
          <input
            type="text"
            name="datahub-url"
            value={keys.datahubUrl ?? ""}
            onChange={(e) => update("datahubUrl", e.target.value)}
            placeholder="http://localhost:8080"
            className="mb-4 h-10 w-full rounded-md border border-input bg-background px-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />

          <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
            Personal access token (needs TOOLS_IS_MUTATION_ENABLED for write-back)
          </label>
          <div className="flex gap-2">
            <input
              type={show.datahubToken ? "text" : "password"}
              name="datahub-token"
              value={keys.datahubToken ?? ""}
              onChange={(e) => update("datahubToken", e.target.value)}
              placeholder="datahub PAT"
              className="h-10 w-full rounded-md border border-input bg-background px-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setShow((s) => ({ ...s, datahubToken: !s.datahubToken }))}
              aria-label="Toggle token visibility"
            >
              {show.datahubToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Stand up a free local instance with the{" "}
            <a
              href="https://docs.datahub.com/docs/quickstart"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-accent hover:underline"
            >
              DataHub quickstart <ExternalLink className="h-3 w-3" />
            </a>
            . Without a connection the app runs on the bundled synthetic lineage.
          </p>
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={save} disabled={!loaded}>
            <Save className="h-4 w-4" /> Save settings
          </Button>
          <Button variant="outline" onClick={clearAll}>
            <Trash2 className="h-4 w-4" /> Clear keys
          </Button>
          <Button variant="ghost" onClick={resetProposals}>
            Reset proposal history
          </Button>
        </div>

        <p className="mt-6 text-xs text-muted-foreground">
          Ready to test?{" "}
          <Link href="/dashboard" className="text-primary hover:underline">
            Back to the dashboard
          </Link>
          .
        </p>
      </main>

      <Footer />
    </div>
  );
}
