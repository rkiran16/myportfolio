# myportfolio

Personal portfolio site for Ravi Kanculakunta, live at [ravikanculakunta.com](https://www.ravikanculakunta.com).

Built with [Astro](https://astro.build) and [Tailwind CSS](https://tailwindcss.com), output as a fully static site.

## Getting started

Requires Node 22 (see `amplify.yml`).

```bash
npm ci
npm run dev
```

Then open the local URL Astro prints (usually http://localhost:4321).

## Scripts

| Script            | What it does                                                      |
| ----------------- | ----------------------------------------------------------------- |
| `npm run dev`     | Start the Astro dev server                                        |
| `npm run build`   | Build the static site into `dist/`                                |
| `npm run preview` | Preview the production build locally                              |
| `npm run check`   | Type-check with `astro check`                                     |
| `npm test`        | Run the Playwright test suite (includes axe accessibility checks) |

## Project structure

```text
src/
  assets/      Images and other static assets
  components/  Astro components
  data/        Site content/data
  layouts/     Page layouts
  pages/       Routes
  scripts/     Client-side scripts
  styles/      Global styles
public/        Files served as-is
tests/         Playwright tests
ai-agents-lab/ AgentLab app (see below)
```

## AgentLab (`ai-agents-lab/`)

A separate Next.js + TypeScript app showcasing AI agents:

- **AI PR Review Agent** — fetches a public GitHub pull request, summarizes intent and risk with Claude Haiku, then deep-reviews it with Claude Sonnet, streaming severity-ranked findings. Includes per-step tracing of model, tokens, latency, and cost.
- **Workflow Builder** — multi-step workflow templates (Repository Brief, Issue to Implementation Plan, Freeform Goal) with GitHub API tool gathering, a human edit checkpoint, and Markdown export.

It is deployed as its own Vercel project with root directory `ai-agents-lab`. Live mode needs `ANTHROPIC_API_KEY` set server-side (see `ai-agents-lab/.env.example`); canned sample runs work without a key. See [`ai-agents-lab/README.md`](ai-agents-lab/README.md) for details.

```bash
cd ai-agents-lab
npm ci
npm run dev
```

## Deployment

The portfolio deploys via AWS Amplify (`amplify.yml`): Node 22, `npm ci`, then `npm run check` and `npm run build`, publishing `dist/`.
