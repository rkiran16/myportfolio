import { fetchPR } from "@/lib/github";
import { reviewPR } from "@/lib/review";
import { getSample } from "@/lib/samples";
import type { ReviewResult, StreamEvent } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Very small in-memory rate limiter for live reviews (per server instance). */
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

function encode(event: StreamEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

async function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function streamSample(sampleId: string, push: (e: StreamEvent) => void): Promise<void> {
  const sample = getSample(sampleId);
  if (!sample) {
    push({ type: "error", message: "Unknown sample." });
    return;
  }
  // Replay canned output through the same event shapes as a live review,
  // with a short pause between steps so the UI motion matches reality.
  push({ type: "step", label: "Load sample PR", status: "running" });
  await delay(450);
  push({
    type: "step",
    label: "Load sample PR",
    status: "done",
    detail: `${sample.result.pr.changedFiles} files · sample data`,
  });
  push({
    type: "step",
    label: "Summarize PR intent & risk",
    status: "done",
    detail: `${sample.result.summary.risk} risk`,
  });
  for (const finding of sample.result.findings) {
    await delay(260);
    push({ type: "finding", finding });
  }
  await delay(300);
  push({ type: "done", result: sample.result });
}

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

  const push = (event: StreamEvent) => {
    controllerRef.c?.enqueue(encoder.encode(encode(event)));
  };

  (async () => {
    try {
      const body = (await req.json().catch(() => ({}))) as {
        prUrl?: string;
        sampleId?: string;
      };

      if (body.sampleId) {
        await streamSample(body.sampleId, push);
        return;
      }

      const ip =
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
      if (rateLimited(ip)) {
        push({
          type: "error",
          message:
            "Rate limit reached (3 live reviews per minute). Wait a moment, or try a sample PR above.",
        });
        return;
      }

      if (!body.prUrl) {
        push({
          type: "error",
          message: "Provide a GitHub PR URL, or choose a sample PR.",
        });
        return;
      }

      push({ type: "step", label: "Fetch PR from GitHub", status: "running" });
      const pr = await fetchPR(body.prUrl);
      push({
        type: "step",
        label: "Fetch PR from GitHub",
        status: "done",
        detail: `${pr.files.length} file(s) to review, ${pr.skipped.length} skipped`,
      });
      if (pr.files.length === 0) {
        push({
          type: "error",
          message:
            "No reviewable files in that PR (everything was filtered as generated/lockfile/binary, or the diff was too large).",
        });
        return;
      }

      const { summary, findings, trace } = await reviewPR(pr, {
        onStep: (label, status, detail) => push({ type: "step", label, status, detail }),
        onFinding: (finding) => push({ type: "finding", finding }),
      });

      const result: ReviewResult = {
        mode: "live",
        pr: {
          title: pr.title,
          author: pr.author,
          url: pr.url,
          changedFiles: pr.files.length,
          additions: pr.additions,
          deletions: pr.deletions,
        },
        summary,
        findings,
        trace,
        skippedFiles: pr.skipped,
        totalCostUSD: trace.reduce((sum, t) => sum + t.costUSD, 0),
        totalLatencyMs: trace.reduce((sum, t) => sum + t.latencyMs, 0),
      };
      push({ type: "done", result });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong during review.";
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
