import Link from "next/link";
import { Radar } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-border bg-card/40">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/15 ring-1 ring-primary/30">
            <Radar className="h-4 w-4 text-primary" />
          </span>
          <div className="text-sm">
            <p className="font-semibold">Lineage Sentinel</p>
            <p className="text-muted-foreground">Built for Build with DataHub: The Agent Hackathon</p>
          </div>
        </div>
        <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <Link href="/dashboard" className="hover:text-foreground">Dashboard</Link>
          <Link href="/settings" className="hover:text-foreground">Settings</Link>
          <a href="https://datahub.com/blog/data-lineage-for-ml/" target="_blank" rel="noreferrer" className="hover:text-foreground">
            Research
          </a>
          <a href="https://docs.datahub.com/docs/act-on-metadata/impact-analysis" target="_blank" rel="noreferrer" className="hover:text-foreground">
            DataHub docs
          </a>
        </nav>
      </div>
      <div className="border-t border-border/60 px-4 py-4 text-center text-xs text-muted-foreground sm:px-6">
        Apache 2.0 licensed. Not affiliated with the DataHub project; built on its open APIs.
      </div>
    </footer>
  );
}
