import { z } from "zod";

export const SeveritySchema = z.enum(["critical", "major", "minor", "nit"]);
export type Severity = z.infer<typeof SeveritySchema>;

export const FindingSchema = z.object({
  severity: SeveritySchema,
  category: z.enum([
    "bug",
    "security",
    "performance",
    "maintainability",
    "architecture",
  ]),
  title: z.string().min(1),
  file: z.string().min(1),
  line: z.string().nullable(),
  explanation: z.string().min(1),
  suggestion: z.string().default(""),
});
export type Finding = z.infer<typeof FindingSchema> & { id: string };

export const SummarySchema = z.object({
  intent: z.string().min(1),
  risk: z.enum(["low", "medium", "high"]),
  architectureImpact: z.string().min(1),
  highlights: z.array(z.string()).default([]),
});
export type ReviewSummary = z.infer<typeof SummarySchema>;

export const ChunkReviewSchema = z.object({
  findings: z.array(FindingSchema).default([]),
});

export interface TraceStep {
  label: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  costUSD: number;
  status: "done" | "skipped" | "sample";
}

export interface PRInfo {
  title: string;
  author: string;
  url: string;
  changedFiles: number;
  additions: number;
  deletions: number;
}

export interface ReviewResult {
  pr: PRInfo;
  summary: ReviewSummary;
  findings: Finding[];
  trace: TraceStep[];
  skippedFiles: string[];
  mode: "live" | "sample";
  totalCostUSD: number;
  totalLatencyMs: number;
}

export type StreamEvent =
  | { type: "step"; label: string; status: "running" | "done" | "info"; detail?: string }
  | { type: "finding"; finding: Finding }
  | { type: "done"; result: ReviewResult }
  | { type: "error"; message: string };

/* ------------------------------------------------------------------ */
/* Mode 2 — Workflow Builder                                           */
/* ------------------------------------------------------------------ */

export type WorkflowTemplateId = "repo-brief" | "issue-plan" | "freeform";

export interface WorkflowInputs {
  /** Public repo URL or owner/repo shorthand (repo-brief; optional context for others). */
  repoUrl?: string;
  /** GitHub issue URL (issue-plan). */
  issueUrl?: string;
  /** Free-form goal (freeform template). */
  goal?: string;
  /** Optional extra context from the user, any template. */
  context?: string;
}

export interface WorkflowSection {
  heading: string;
  body: string;
}

export const DraftSchema = z.object({
  intro: z.string().default(""),
  sections: z
    .array(z.object({ heading: z.string().min(1), body: z.string().min(1) }))
    .min(1)
    .max(8),
});
export type Draft = z.infer<typeof DraftSchema>;

export interface WorkflowResult {
  template: WorkflowTemplateId;
  title: string;
  intro: string;
  sections: WorkflowSection[];
  sources: string[];
  trace: TraceStep[];
  mode: "live" | "sample";
  totalCostUSD: number;
  totalLatencyMs: number;
}

export type WorkflowStreamEvent =
  | { type: "step"; label: string; status: "running" | "done" | "info"; detail?: string }
  | { type: "section"; section: WorkflowSection; index: number }
  | { type: "done"; result: WorkflowResult }
  | { type: "error"; message: string };
