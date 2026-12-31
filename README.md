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
```

## AgentLab

AgentLab (AI PR Review Agent + Workflow Builder) lives in its own
repository, [`rkiran16/ai-agents-lab`](https://github.com/rkiran16/ai-agents-lab),
deployed separately on Vercel. This site only links to it.

## Deployment

The portfolio deploys via AWS Amplify (`amplify.yml`): Node 22, `npm ci`, then `npm run check` and `npm run build`, publishing `dist/`.
