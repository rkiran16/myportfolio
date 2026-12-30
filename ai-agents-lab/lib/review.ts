import Anthropic from "@anthropic-ai/sdk";
import type { PRBundle } from "./github";
import {
  ChunkReviewSchema,
  SummarySchema,
  type Finding,
  type ReviewSummary,
  type TraceStep,
} from "./types";

/**
 * Multi-step review engine:
 *  1. Fast model (Haiku) summarizes PR intent + risk from metadata/file list.
 *  2. Smart model (Sonnet) deep-reviews small file chunks, emitting
 *     structured findings that stream to the UI as they complete.
 * Every step is traced with tokens, latency, and estimated cost.
 */

export const FAST_MODEL = process.env.ANTHROPIC_MODEL_FAST ?? "claude-haiku-4-5";
// claude-sonnet-4-5 was retired 2026-11-30; Sonnet 5.6 is the current smart model.
export const SMART_MODEL = process.env.ANTHROPIC_MODEL_SMART ?? "claude-sonnet-5-6";

/** USD per million tokens (approximate list prices, used for estimates). */
function priceFor(model: string): { input: number; output: number } {
  if (model.includes("haiku")) return { input: 1, output: 5 };
  if (model.includes("sonnet-5")) return { input: 2, output: 10 };
  return { input: 3, output: 15 };
}

function costUSD(model: string, inputTokens: number, outputTokens: number): number {
  const p = priceFor(model);
  return (inputTokens * p.input + outputTokens * p.output) / 1_000_000;
}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "No ANTHROPIC_API_KEY configured on the server. Add it in the deployment environment (see .env.example), or try a sample.",
    );
  }
  client ??= new Anthropic({ apiKey });
  return client;
}

interface CallResult {
  text: string;
  trace: TraceStep;
}

export async function callModel(
  label: string,
  model: string,
  system: string,
  user: string,
  maxTokens = 2048,
): Promise<CallResult> {
  const started = Date.now();
  let res: Awaited<ReturnType<Anthropic["messages"]["create"]>>;
  try {
    res = await getClient().messages.create({
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: user }],
    });
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status === 404) {
      throw new Error(
        `Model "${model}" is unavailable (it may have been retired). Update the ANTHROPIC_MODEL_FAST / ANTHROPIC_MODEL_SMART env vars or the defaults in lib/review.ts.`,
      );
    }
    throw err;
  }
  const latencyMs = Date.now() - started;
  const text = res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");
  const inputTokens = res.usage.input_tokens;
  const outputTokens = res.usage.output_tokens;
  return {
    text,
    trace: {
      label,
      model,
      inputTokens,
      outputTokens,
      latencyMs,
      costUSD: costUSD(model, inputTokens, outputTokens),
      status: "done",
    },
  };
}

/** Extracts and validates a JSON object from a model response. */
export function parseJSON<T>(raw: string, schema: { parse: (v: unknown) => T }): T {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("Model did not return JSON");
  return schema.parse(JSON.parse(raw.slice(start, end + 1)));
}

const SUMMARY_SYSTEM = `You are a senior staff engineer writing a pull-request briefing for a tech lead.
Respond with ONLY valid JSON, no markdown fences, in exactly this shape:
{"intent": "what this PR is trying to do, 1-2 sentences", "risk": "low" | "medium" | "high", "architectureImpact": "how this changes the system, its boundaries, or data flow — 1-3 sentences", "highlights": ["notable implementation choices, up to 4 short bullets"]}`;

export async function summarizePR(pr: PRBundle): Promise<{ summary: ReviewSummary; trace: TraceStep }> {
  const fileList = pr.files
    .map((f) => `- ${f.filename} (+${f.additions}/-${f.deletions})`)
    .join("\n");
  const user = `PR title: ${pr.title}
Author: ${pr.author}
Files changed: ${pr.files.length} reviewed, ${pr.skipped.length} skipped
Additions: ${pr.additions}, Deletions: ${pr.deletions}

PR description:
${pr.body || "(no description)"}

Reviewed files:
${fileList}`;
  const { text, trace } = await callModel(
    "Summarize PR intent & risk",
    FAST_MODEL,
    SUMMARY_SYSTEM,
    user,
    1024,
  );
  return { summary: parseJSON(text, SummarySchema), trace };
}

const REVIEW_SYSTEM = `You are a meticulous senior code reviewer. You review diffs streamed from GitHub pull requests.
Rules:
- Only report real, defensible issues. If a file is fine, report nothing for it. Never invent issues to fill space.
- Check for: correctness bugs, security problems (injection, auth, secrets, unsafe input), performance pitfalls, and maintainability problems that will bite later.
- For each finding give the file, the line or hunk location if identifiable (else null), a clear explanation of the impact, and a concrete suggested fix (short code snippet or precise instruction; empty string if no fix applies).
- Severity: "critical" = exploitable/security or data loss/crash in normal use; "major" = bug likely hit in real use or serious performance issue; "minor" = edge-case bug or meaningful maintainability issue; "nit" = small style/readability point worth fixing.
Respond with ONLY valid JSON, no markdown fences, in exactly this shape:
{"findings": [{"severity": "critical|major|minor|nit", "category": "bug|security|performance|maintainability|architecture", "title": "short headline", "file": "path/from/diff", "line": "L42" or null, "explanation": "what is wrong and why it matters", "suggestion": "concrete fix"}]}`;

interface Chunk {
  label: string;
  content: string;
}

function chunkFiles(pr: PRBundle): Chunk[] {
  const chunks: Chunk[] = [];
  let current: string[] = [];
  let currentChars = 0;
  const flush = () => {
    if (current.length) chunks.push({ label: `Review ${chunks.length + 1}`, content: current.join("\n\n") });
    current = [];
    currentChars = 0;
  };
  for (const f of pr.files) {
    const block = `### File: ${f.filename} (${f.status}, +${f.additions}/-${f.deletions})\n\`\`\`diff\n${f.patch}\n\`\`\``;
    if (currentChars + block.length > 12_000 && current.length) flush();
    current.push(block);
    currentChars += block.length;
  }
  flush();
  return chunks;
}

export interface ReviewCallbacks {
  onStep: (label: string, status: "running" | "done" | "info", detail?: string) => void;
  onFinding: (finding: Finding) => void;
}

export async function reviewPR(
  pr: PRBundle,
  callbacks: ReviewCallbacks,
): Promise<{ summary: ReviewSummary; findings: Finding[]; trace: TraceStep[] }> {
  const trace: TraceStep[] = [];
  const findings: Finding[] = [];
  let counter = 0;

  callbacks.onStep("Summarize PR intent & risk", "running");
  const { summary, trace: summaryTrace } = await summarizePR(pr);
  trace.push(summaryTrace);
  callbacks.onStep("Summarize PR intent & risk", "done", `${summary.risk} risk`);

  const chunks = chunkFiles(pr);
  for (const chunk of chunks) {
    callbacks.onStep(chunk.label, "running", `${pr.files.length} files in ${chunks.length} batch(es)`);
    try {
      const { text, trace: stepTrace } = await callModel(
        chunk.label,
        SMART_MODEL,
        REVIEW_SYSTEM,
        `Review these diffs from the PR "${pr.title}":\n\n${chunk.content}`,
      );
      trace.push(stepTrace);
      const parsed = parseJSON(text, ChunkReviewSchema);
      for (const f of parsed.findings) {
        const finding: Finding = { ...f, id: `f${++counter}` };
        findings.push(finding);
        callbacks.onFinding(finding);
      }
      callbacks.onStep(chunk.label, "done", `${parsed.findings.length} finding(s)`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "unknown error";
      trace.push({
        label: chunk.label,
        model: SMART_MODEL,
        inputTokens: 0,
        outputTokens: 0,
        latencyMs: 0,
        costUSD: 0,
        status: "skipped",
      });
      callbacks.onStep(chunk.label, "info", `Skipped — ${message}`);
    }
  }

  const severityRank = { critical: 0, major: 1, minor: 2, nit: 3 } as const;
  findings.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  return { summary, findings, trace };
}
