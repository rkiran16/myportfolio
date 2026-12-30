import { SAMPLE_WORKFLOW } from "@/lib/samples";
import type {
  WorkflowInputs,
  WorkflowStreamEvent,
  WorkflowTemplateId,
} from "@/lib/types";
import { runWorkflow } from "@/lib/workflow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Very small in-memory rate limiter for live workflow runs (per instance). */
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 3;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

function encode(event: WorkflowStreamEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

async function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function streamSample(push: (e: WorkflowStreamEvent) => void): Promise<void> {
  push({ type: "step", label: "Tool: fetch repository", status: "running" });
  await delay(500);
  push({
    type: "step",
    label: "Tool: fetch repository",
    status: "done",
    detail: "README + tree + metadata · sample data",
  });
  push({
    type: "step",
    label: "Analyze repository",
    status: "done",
    detail: "5 key point(s)",
  });
  push({ type: "step", label: "Draft technical brief", status: "running" });
  for (const [index, section] of SAMPLE_WORKFLOW.sections.entries()) {
    await delay(280);
    push({ type: "section", index, section });
  }
  push({
    type: "step",
    label: "Draft technical brief",
    status: "done",
    detail: `${SAMPLE_WORKFLOW.sections.length} section(s) drafted`,
  });
  await delay(250);
  push({ type: "done", result: SAMPLE_WORKFLOW });
}

const TEMPLATES: WorkflowTemplateId[] = ["repo-brief", "issue-plan", "freeform"];

export async function POST(req: Request) {
  const encoder = new TextEncoder();
  const controllerRef: {
    c: ReadableStreamDefaultController<Uint8Array> | null;
  } = { c: null };

  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      controllerRef.c = c;
    },
  });

  const push = (event: WorkflowStreamEvent) => {
    controllerRef.c?.enqueue(encoder.encode(encode(event)));
  };

  (async () => {
    try {
      const body = (await req.json().catch(() => ({}))) as {
        template?: WorkflowTemplateId;
        inputs?: WorkflowInputs;
        sample?: boolean;
      };

      if (body.sample) {
        await streamSample(push);
        return;
      }

      const ip =
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
      if (rateLimited(ip)) {
        push({
          type: "error",
          message:
            "Rate limit reached (3 live workflow runs per minute). Wait a moment, or try the sample workflow.",
        });
        return;
      }

      if (!body.template || !TEMPLATES.includes(body.template)) {
        push({
          type: "error",
          message: "Choose a workflow template: repo-brief, issue-plan, or freeform.",
        });
        return;
      }

      const result = await runWorkflow(body.template, body.inputs ?? {}, {
        onStep: (label, status, detail) =>
          push({ type: "step", label, status, detail }),
        onSection: (section, index) => push({ type: "section", section, index }),
      });
      push({ type: "done", result });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong running the workflow.";
      push({ type: "error", message });
    } finally {
      controllerRef.c?.close();
    }
  })();

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
