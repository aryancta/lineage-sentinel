import { NextRequest, NextResponse } from "next/server";
import { getModel } from "@/lib/seed";
import { runAudit } from "@/lib/risk";
import type { AuditResult } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function enrichWithAnthropic(
  result: AuditResult,
  apiKey: string,
  model: string,
): Promise<AuditResult> {
  const findingsForPrompt = result.findings.map((f) => ({
    id: f.id,
    type: f.type,
    severity: f.severity,
    summary: f.summary,
  }));

  const prompt =
    "You are Lineage Sentinel, an ML supply-chain risk agent auditing DataHub lineage. " +
    "For each finding below, write one crisp plain-English explanation (2-3 sentences) that a " +
    "non-expert on-call engineer can act on. Do not use em dashes. Return strict JSON: " +
    'an array of {"id": string, "explanation": string}. Findings: ' +
    JSON.stringify(findingsForPrompt);

  const resp = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: model || "claude-3-5-sonnet-latest",
      max_tokens: 1200,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!resp.ok) throw new Error(`Anthropic request failed: ${resp.status}`);
  const data = await resp.json();
  const text: string = data?.content?.[0]?.text ?? "";
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) throw new Error("Could not parse Anthropic response");
  const parsed: { id: string; explanation: string }[] = JSON.parse(match[0]);
  const byId = new Map(parsed.map((p) => [p.id, p.explanation]));

  return {
    ...result,
    engine: "anthropic",
    findings: result.findings.map((f) =>
      byId.has(f.id) ? { ...f, explanation: byId.get(f.id)! } : f,
    ),
  };
}

export async function POST(req: NextRequest) {
  let body: { modelId?: string } = {};
  try {
    body = await req.json();
  } catch {
    // empty body is fine, fall through to error below
  }

  const modelId = body.modelId;
  if (!modelId) {
    return NextResponse.json({ error: "modelId is required" }, { status: 400 });
  }
  const model = getModel(modelId);
  if (!model) {
    return NextResponse.json({ error: `Unknown model: ${modelId}` }, { status: 404 });
  }

  const base = runAudit(model, "heuristic");

  const apiKey = req.headers.get("x-user-anthropic-key")?.trim();
  const preferredModel = req.headers.get("x-user-anthropic-model")?.trim() || "";

  if (!apiKey) {
    return NextResponse.json({ ...base, note: "demo" });
  }

  try {
    const enriched = await enrichWithAnthropic(base, apiKey, preferredModel);
    return NextResponse.json({ ...enriched, note: "live" });
  } catch (err) {
    // Degrade gracefully: return the heuristic result and tell the client why.
    return NextResponse.json({
      ...base,
      note: "fallback",
      error: err instanceof Error ? err.message : "Anthropic enrichment failed",
    });
  }
}
