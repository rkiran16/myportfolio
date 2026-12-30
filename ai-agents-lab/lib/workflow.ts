import {
  fetchIssueContext,
  fetchRepoContext,
  parseIssueUrl,
  parseRepoUrl,
  type IssueContext,
  type RepoContext,
} from "./github";
import { callModel, parseJSON, FAST_MODEL, SMART_MODEL } from "./review";
import {
  DraftSchema,
  type Draft,
  type TraceStep,
  type WorkflowInputs,
  type WorkflowResult,
  type WorkflowSection,
  type WorkflowTemplateId,
} from "./types";
import { z } from "zod";

/**
 * Mode 2 — Workflow Builder engine.
 *
 * Each template runs the same shape:
 *  1. Gather — tool calls (GitHub API) collect grounded context.
 *  2. Analyze — fast model structures what was gathered.
 *  3. Draft — smart model writes sectioned markdown draft.
 * The UI then pauses at a human checkpoint so the user edits before export.
 */

export interface WorkflowCallbacks {
  onStep: (
    label: string,
    status: "running" | "done" | "info",
    detail?: string,
  ) => void;
  onSection: (section: WorkflowSection, index: number) => void;
}

const AnalysisSchema = z.object({
  summary: z.string(),
  keyPoints: z.array(z.string()).default([]),
  unknowns: z.array(z.string()).default([]),
});

function toolStep(label: string, latencyMs: number): TraceStep {
  return {
    label,
    model: "github-api",
    inputTokens: 0,
    outputTokens: 0,
    latencyMs,
    costUSD: 0,
    status: "done",
  };
}

async function timed<T>(fn: () => Promise<T>): Promise<{ value: T; latencyMs: number }> {
  const started = Date.now();
  const value = await fn();
  return { value, latencyMs: Date.now() - started };
}

function repoContextText(ctx: RepoContext): string {
  return [
    `Repository: ${ctx.fullName} (${ctx.url})`,
    `Description: ${ctx.description || "(none)"}`,
    `Primary language: ${ctx.language} · Stars: ${ctx.stars} · Forks: ${ctx.forks}`,
    `License: ${ctx.license} · Default branch: ${ctx.defaultBranch}`,
    ctx.topics.length ? `Topics: ${ctx.topics.join(", ")}` : "",
    ctx.homepage ? `Homepage: ${ctx.homepage}` : "",
    "",
    "Root entries:",
    ctx.rootEntries.map((e) => `- ${e}`).join("\n") || "- (unavailable)",
    "",
    "README (truncated):",
    ctx.readme,
  ]
    .filter(Boolean)
    .join("\n");
}

function issueContextText(ctx: IssueContext): string {
  return [
    `Issue: ${ctx.title} (${ctx.url})`,
    `State: ${ctx.state} · Author: ${ctx.author}`,
    ctx.labels.length ? `Labels: ${ctx.labels.join(", ")}` : "Labels: (none)",
    "",
    "Body:",
    ctx.body || "(empty)",
    "",
    ctx.comments.length
      ? `Recent comments (${ctx.comments.length}):\n${ctx.comments
          .map((c) => `- @${c.author}: ${c.body}`)
          .join("\n")}`
      : "Comments: (none)",
  ].join("\n");
}

const ANALYZE_SYSTEM = `You analyze gathered context for a downstream drafting step.
Respond with ONLY valid JSON, no markdown fences:
{"summary": "2-3 sentence synthesis of purpose and scope", "keyPoints": ["up to 6 concrete facts that matter for the draft"], "unknowns": ["up to 4 things the context does NOT establish — flag these instead of inventing"]}`;

const DRAFT_SYSTEM = `You are a senior engineer writing a clear, professional markdown document.
Rules:
- Write only what the provided analysis and context support. For anything unknown, say it is unknown or mark it as an assumption — never fabricate specifics (versions, file names, metrics, dates).
- Each section body is markdown: short paragraphs and "-" bullet lists are welcome.
- Be concrete and useful, not boilerplate. Prefer the facts given over generic advice.
Respond with ONLY valid JSON, no markdown fences:
{"intro": "1-3 sentence introduction to the document", "sections": [{"heading": "Section heading", "body": "markdown body"}]}`;

async function analyze(
  label: string,
  contextText: string,
  focus: string,
  trace: TraceStep[],
  cb: WorkflowCallbacks,
): Promise<z.infer<typeof AnalysisSchema>> {
  cb.onStep(label, "running");
  const { text, trace: stepTrace } = await callModel(
    label,
    FAST_MODEL,
    ANALYZE_SYSTEM,
    `Focus: ${focus}\n\n${contextText}`,
    1024,
  );
  trace.push(stepTrace);
  const analysis = parseJSON(text, AnalysisSchema);
  cb.onStep(label, "done", `${analysis.keyPoints.length} key point(s)`);
  return analysis;
}

async function draftSections(
  label: string,
  instructions: string,
  analysis: z.infer<typeof AnalysisSchema>,
  trace: TraceStep[],
  cb: WorkflowCallbacks,
): Promise<Draft> {
  cb.onStep(label, "running");
  const user = [
    instructions,
    "",
    "Analysis:",
    `Summary: ${analysis.summary}`,
    "",
    "Key points:",
    analysis.keyPoints.map((k) => `- ${k}`).join("\n") || "- (none)",
    "",
    "Unknowns (do not invent answers to these):",
    analysis.unknowns.map((u) => `- ${u}`).join("\n") || "- (none listed)",
  ].join("\n");
  const { text, trace: stepTrace } = await callModel(
    label,
    SMART_MODEL,
    DRAFT_SYSTEM,
    user,
    4096,
  );
  trace.push(stepTrace);
  const draft = parseJSON(text, DraftSchema);
  draft.sections.forEach((s, i) => cb.onSection(s, i));
  cb.onStep(label, "done", `${draft.sections.length} section(s) drafted`);
  return draft;
}

function finalize(
  template: WorkflowTemplateId,
  title: string,
  draft: Draft,
  sources: string[],
  trace: TraceStep[],
): WorkflowResult {
  return {
    template,
    title,
    intro: draft.intro,
    sections: draft.sections,
    sources,
    trace,
    mode: "live",
    totalCostUSD: trace.reduce((s, t) => s + t.costUSD, 0),
    totalLatencyMs: trace.reduce((s, t) => s + t.latencyMs, 0),
  };
}

export async function runWorkflow(
  template: WorkflowTemplateId,
  inputs: WorkflowInputs,
  cb: WorkflowCallbacks,
): Promise<WorkflowResult> {
  const trace: TraceStep[] = [];
  const extra = inputs.context?.trim()
    ? `\n\nAdditional context from the user:\n${inputs.context.trim().slice(0, 6_000)}`
    : "";

  if (template === "repo-brief") {
    const parsed = inputs.repoUrl ? parseRepoUrl(inputs.repoUrl) : null;
    if (!parsed) {
      throw new Error(
        "Enter a public repository URL (https://github.com/owner/repo) or shorthand (owner/repo).",
      );
    }
    cb.onStep("Tool: fetch repository", "running");
    const { value: repo, latencyMs } = await timed(() =>
      fetchRepoContext(parsed.owner, parsed.repo),
    );
    trace.push(toolStep("Tool: fetch repository", latencyMs));
    cb.onStep("Tool: fetch repository", "done", `${repo.rootEntries.length} root entries + README`);

    const analysis = await analyze(
      "Analyze repository",
      `${repoContextText(repo)}${extra}`,
      "What this project is, its stack, architecture, structure, and how someone would get started.",
      trace,
      cb,
    );
    const draft = await draftSections(
      "Draft technical brief",
      `Draft a technical brief about the repository ${repo.fullName}. Use exactly these section headings in order: "Overview", "Architecture & structure", "Key components", "Getting started", "Notable patterns & caveats". Title the document "${repo.fullName} — Technical Brief".`,
      analysis,
      trace,
      cb,
    );
    return finalize(
      template,
      `${repo.fullName} — Technical Brief`,
      draft,
      [repo.url],
      trace,
    );
  }

  if (template === "issue-plan") {
    const parsed = inputs.issueUrl ? parseIssueUrl(inputs.issueUrl) : null;
    if (!parsed) {
      throw new Error(
        "Enter a GitHub issue URL (https://github.com/owner/repo/issues/123). For pull requests, use the AI PR Review Agent (Mode 1).",
      );
    }
    if (parsed.isPull) {
      throw new Error(
        "That's a pull request URL — drop it into the AI PR Review Agent (Mode 1) instead.",
      );
    }
    cb.onStep("Tool: fetch issue", "running");
    const { value: issue, latencyMs: issueMs } = await timed(() =>
      fetchIssueContext(parsed.owner, parsed.repo, parsed.number),
    );
    trace.push(toolStep("Tool: fetch issue", issueMs));
    cb.onStep("Tool: fetch issue", "done", issue.title);

    cb.onStep("Tool: fetch repository context", "running");
    const { value: repo, latencyMs: repoMs } = await timed(() =>
      fetchRepoContext(parsed.owner, parsed.repo),
    );
    trace.push(toolStep("Tool: fetch repository context", repoMs));
    cb.onStep("Tool: fetch repository context", "done", `${repo.fullName} tree + README`);

    const analysis = await analyze(
      "Analyze issue & codebase fit",
      `${issueContextText(issue)}\n\n--- Repository context ---\n${repoContextText(repo)}${extra}`,
      "What the issue asks for, its scope, acceptance signals in the discussion, and how it fits this codebase.",
      trace,
      cb,
    );
    const draft = await draftSections(
      "Draft implementation plan",
      `Draft an implementation plan for issue "${issue.title}" in ${repo.fullName}. Use exactly these section headings in order: "Goal & context", "Proposed approach", "Step-by-step plan", "Files likely touched", "Risks & edge cases", "Testing plan". In "Files likely touched", name only files/areas evidenced by the tree, README, or issue — label anything inferred as an estimate. Title the document "Implementation Plan: ${issue.title}".`,
      analysis,
      trace,
      cb,
    );
    return finalize(
      template,
      `Implementation Plan: ${issue.title}`,
      draft,
      [issue.url, repo.url],
      trace,
    );
  }

  // freeform
  const goal = inputs.goal?.trim();
  if (!goal) {
    throw new Error("Describe the goal for this workflow first.");
  }
  cb.onStep("Prepare goal & context", "running");
  const { latencyMs } = await timed(async () => undefined);
  trace.push({
    label: "Prepare goal & context",
    model: "local",
    inputTokens: 0,
    outputTokens: 0,
    latencyMs,
    costUSD: 0,
    status: "done",
  });
  cb.onStep(
    "Prepare goal & context",
    "done",
    inputs.context?.trim() ? "goal + your context" : "goal only",
  );

  const analysis = await analyze(
    "Clarify goal",
    `User goal:\n${goal.slice(0, 6_000)}${extra}`,
    "Restate the objective crisply, the concrete deliverables, and any constraints or unknowns implied by the goal.",
    trace,
    cb,
  );
  const draft = await draftSections(
    "Draft document",
    `Produce the document this goal calls for: "${goal.slice(0, 500)}". Choose 4-6 section headings that fit the requested deliverable (for a plan: summary, steps, risks, success criteria; for a document/proposal: structure it as a reader would expect). If the goal asks for a decision or recommendation, include a clear recommendation with reasoning. Title page comes from the goal — set intro accordingly.`,
    analysis,
    trace,
    cb,
  );
  return finalize(template, goal.slice(0, 90), draft, [], trace);
}
