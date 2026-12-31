# AGENTS.md — rules for AI coding agents (and humans vibe coding)

This repo is a **static portfolio/resume site**. It presents Ravi's work and
links out to external apps; it does not host those apps. Keep it that way:
small, fast, accessible, and boring in the best sense. If a change makes the
site more complex, it is probably the wrong change.

## Stack (do not swap without explicit approval)

- Astro 5, static output (`output: 'static'` in `astro.config.mjs`)
- Tailwind CSS 4 via the Vite plugin; design tokens as CSS variables in
  `src/styles/global.css`
- TypeScript, strict mode
- Playwright + axe for tests
- Node 22; npm (lockfile is committed — never hand-edit it)
- Deployed on AWS Amplify (`amplify.yml` runs `npm run check` + `npm run build`)

No new frameworks, no client-side app state, no backend, no database.
External projects are **linked** (see `workSamples` in the data file), never
embedded or reimplemented here.

## Where things live

```text
src/data/portfolio.ts   ALL content facts: name, role, intro, skills,
                        work samples, experience, certifications, education
src/components/         Presentational Astro components (Header, Overview,
                        Resume, WorkSamples)
src/layouts/            Page shell (Layout.astro: head, skip link, header)
src/pages/              Routes (currently just index.astro)
src/scripts/            Small progressive-enhancement scripts only
src/styles/global.css   Tailwind import + design tokens + base styles
src/assets/             Images imported through Astro (optimized at build)
public/                 Files served as-is (favicon, robots.txt)
tests/                  Playwright suite
ai-agents-lab/          SEPARATE app (see below) — not part of this site
```

## The patterns (follow these; don't invent new ones)

1. **Content lives in `src/data/portfolio.ts`, nowhere else.** Components
   render data; they never hardcode names, dates, links, or facts. Adding a
   project/cert/job = editing the data file (and its types if needed), not
   the components. Images are imported in the data file so Astro optimizes
   them.
2. **Components are presentational.** Props in, markup out. No fetching, no
   global state, no side effects in components.
3. **JavaScript is progressive enhancement only.** The site must work with
   JS disabled (tests assert this). Scripts in `src/scripts/` enhance;
   they never gate content. Respect `prefers-reduced-motion`.
4. **Style with Tailwind utilities + the CSS variables** in `global.css`
   (`--bg`, `--panel`, `--text`, `--muted`, `--accent`, ...). Don't introduce
   new hex colors in components; add a token if you truly need one. No inline
   `style=` attributes.
5. **Accessibility is a feature, not a polish step.** Semantic HTML, one
   logical heading order, visible focus, skip link stays, alt text on
   images, `aria-current` where relevant. The axe tests must pass.
6. **Match the surrounding style.** Single quotes in TS/Astro frontmatter,
   semicolons, 2-space indent. Don't reformat files you aren't changing.
7. **No new dependencies without justification** in the PR description:
   what it does, why the platform/existing deps can't, and its size. Prefer
   deleting code to adding it.

## ai-agents-lab/ is a separate app

`ai-agents-lab/` is an independent Next.js app with its own `package.json`,
lockfile, and deployment. The root `tsconfig.json` excludes it on purpose.

- Never import across the boundary in either direction.
- Never add its dependencies to the root `package.json` (or vice versa).
- Changes there follow its own README; portfolio changes should not need to
  touch it. (It is slated to move to its own repository.)

## Do not touch

- `.env*` files — never create, commit, or print secrets. (`.gitignore`
  covers them; keep it that way.)
- `package-lock.json` by hand — only via `npm install`.
- `amplify.yml` deploy behavior, unless the change is explicitly about
  deployment.
- Test assertions that encode content facts, unless the fact itself changed
  — and then update the test in the same PR and say so.

## Workflow

- Small PRs, one concern each. Branch names like `feat/...`, `fix/...`,
  `chore/...`, `docs/...`.
- Conventional-commit style messages: `feat(portfolio): ...`,
  `fix(...)`, `chore(...)`, `docs(...)`.
- PR description says what changed and why; screenshots for visual changes.

## Definition of done — run these and report the results

```bash
npm ci            # if dependencies changed or node_modules is stale
npm run check     # astro check (types)
npm run build     # static build must succeed
npm test          # Playwright + axe suite
```

A change is not done until all three pass, or the PR description explicitly
states which one fails and why. If you changed content facts, confirm the
tests still assert the right facts. If you changed behavior or structure,
update `README.md` (and this file) in the same PR.
