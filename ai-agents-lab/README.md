# AgentLab

Agentic AI tools for software engineers — built by [Ravi Kanculakunta](https://www.ravikanculakunta.com).

## Mode 1: AI PR Review Agent

Paste a public GitHub PR URL and get a structured code review:

1. **Fetch + filter** — the diff is pulled from the GitHub API; lockfiles, binaries, and generated files are skipped, with hard size caps.
2. **Summarize** — a fast model (Claude Haiku) briefs intent, risk level, and architecture impact.
3. **Deep review** — a stronger model (Claude Sonnet) reviews file batches and streams findings live: severity, category, file/line, explanation, suggested fix.
4. **Trace** — every step reports model, input/output tokens, latency, and estimated cost. Results copy/download as Markdown.

Two canned sample PRs are built in so visitors get the full experience instantly without API credits.

## Mode 2: Workflow Builder (in progress)

Multi-step autonomous workflows (Plan → Gather → Draft → human approval → Export) reusing the same agent infrastructure: structured outputs, tool calls, and per-step tracing.

## Stack

- Next.js 15 (App Router) + TypeScript + Zod
- Anthropic Claude via `@anthropic-ai/sdk` (server-side only)
- SSE streaming from the API route to the UI
- No database — stateless, with a small in-memory rate limiter on live reviews

## Run locally

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY for live reviews (samples work without one)
npm run dev                  # http://localhost:3000
```

Sample PRs work with no key at all. Live PR reviews need `ANTHROPIC_API_KEY` set in `.env.local` (never expose it client-side).

## Deploy (Vercel)

1. Push this repo to GitHub.
2. In [Vercel](https://vercel.com/new), import the repo and set **Root Directory** to `ai-agents-lab` (this app lives in a subfolder of the portfolio repo).
3. Add environment variables: `ANTHROPIC_API_KEY` (required for live mode), optionally `GITHUB_TOKEN`, `ANTHROPIC_MODEL_FAST`, `ANTHROPIC_MODEL_SMART`.
4. Deploy. Point the Portfolio's Work samples at the deployment URL.
