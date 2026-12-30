import type { ReviewResult } from "./types";

/**
 * Canned sample reviews so visitors can try the full experience instantly,
 * without a live API key or burning credits. Clearly labeled as samples.
 */

export interface SampleReview {
  id: string;
  label: string;
  description: string;
  result: ReviewResult;
}

const sampleRestApi: SampleReview = {
  id: "sample-rest-api",
  label: "Sample: REST API with auth bug",
  description: "Express API diff containing a SQL injection and a missing auth check.",
  result: {
    mode: "sample",
    pr: {
      title: "feat(api): add user search endpoint with filters",
      author: "jdoe",
      url: "https://github.com/example/store-api/pull/42",
      changedFiles: 3,
      additions: 148,
      deletions: 12,
    },
    summary: {
      intent:
        "Adds a GET /users/search endpoint with query filters for name, role, and account status, plus pagination.",
      risk: "high",
      architectureImpact:
        "Introduces a new public-facing read endpoint that queries the users table directly from the route handler, bypassing the existing repository layer — so future auth/audit rules added to the repository will not apply to this path.",
      highlights: [
        "Optional filters are composed dynamically into the SQL string",
        "Pagination defaults to 50 rows with a caller-controlled page size",
        "New endpoint added without extending the route-level auth middleware chain",
      ],
    },
    findings: [
      {
        id: "s1",
        severity: "critical",
        category: "security",
        title: "SQL injection via unsanitized `name` filter",
        file: "src/routes/users.ts",
        line: "L38",
        explanation:
          "The `name` query parameter is interpolated directly into the SQL string (`WHERE name LIKE '%${name}%'`). An attacker can break out of the string literal with a quote and modify the query, e.g. `' OR 1=1 --`, exposing every user record or enabling UNION-based data extraction.",
        suggestion:
          "Use a parameterized query: `db.query('SELECT ... WHERE name LIKE ?', [`%${name}%`])`, or pass parameters through your query builder's bound-parameter API. Never interpolate request input into SQL.",
      },
      {
        id: "s2",
        severity: "critical",
        category: "security",
        title: "Endpoint registered without authentication middleware",
        file: "src/routes/users.ts",
        line: "L12",
        explanation:
          "Every other admin-facing route is mounted behind `requireAdmin`, but this new route is registered directly on the router. Anyone on the internet can enumerate users and their roles/statuses.",
        suggestion:
          "Mount it like the sibling routes: `router.get('/search', requireAdmin, handler)` — and ideally add a regression test asserting unauthenticated requests get 401.",
      },
      {
        id: "s3",
        severity: "major",
        category: "performance",
        title: "Unbounded `limit` allows full-table scans",
        file: "src/routes/users.ts",
        line: "L51",
        explanation:
          "`limit` is read straight from the query string with no ceiling. `?limit=1000000` forces the database to materialize and serialize the entire users table in one request — an easy denial-of-service vector.",
        suggestion:
          "Clamp it: `const limit = Math.min(Math.max(parseInt(req.query.limit ?? '50', 10) || 50, 1), 100);`",
      },
      {
        id: "s4",
        severity: "minor",
        category: "bug",
        title: "NaN page size when `limit` is non-numeric",
        file: "src/routes/users.ts",
        line: "L49",
        explanation:
          "`parseInt('abc')` yields NaN, which is then used as the LIMIT/OFFSET bound. Depending on the driver this throws at runtime or silently returns no rows — a confusing failure for a client typo.",
        suggestion:
          "Validate with `Number.isNaN` and fall back to the default (see the clamp in the `limit` fix above).",
      },
      {
        id: "s5",
        severity: "nit",
        category: "maintainability",
        title: "Filter-building logic duplicated from products route",
        file: "src/routes/users.ts",
        line: "L54",
        explanation:
          "The dynamic WHERE-clause assembly is a near-copy of the helper already in `products.ts`. The next filter fix will need to be made in two places, and the two copies will drift.",
        suggestion:
          "Extract a shared `buildWhere(filters)` helper into `src/lib/query.ts` and use it from both routes.",
      },
    ],
    trace: [
      {
        label: "Summarize PR intent & risk",
        model: "claude-haiku-4-5",
        inputTokens: 842,
        outputTokens: 311,
        latencyMs: 1180,
        costUSD: 0.0024,
        status: "sample",
      },
      {
        label: "Review 1",
        model: "claude-sonnet-4-5",
        inputTokens: 4120,
        outputTokens: 1287,
        latencyMs: 6400,
        costUSD: 0.0317,
        status: "sample",
      },
    ],
    skippedFiles: ["package-lock.json (generated/lockfile/binary)"],
    totalCostUSD: 0.0341,
    totalLatencyMs: 7580,
  },
};

const sampleReactHook: SampleReview = {
  id: "sample-react-hook",
  label: "Sample: React hook with race condition",
  description: "A data-fetching hook diff with a stale-response race and missing cleanup.",
  result: {
    mode: "sample",
    pr: {
      title: "feat(dashboard): live-refreshing metrics hook",
      author: "asmith",
      url: "https://github.com/example/dashboard/pull/17",
      changedFiles: 2,
      additions: 96,
      deletions: 4,
    },
    summary: {
      intent:
        "Adds a `useMetrics` hook that fetches dashboard metrics for the selected account and refreshes every 30 seconds, plus a component that renders them.",
      risk: "medium",
      architectureImpact:
        "Polling is implemented inside the hook itself, so every mounted component instance creates its own interval and request stream. If two widgets use the hook, the API gets duplicate traffic and the two views can disagree.",
      highlights: [
        "30-second polling via setInterval inside the hook",
        "Account switching triggers an immediate refetch",
        "Loading state only surfaced on the very first fetch",
      ],
    },
    findings: [
      {
        id: "s1",
        severity: "major",
        category: "bug",
        title: "Race condition: stale responses can overwrite fresh data",
        file: "src/hooks/useMetrics.ts",
        line: "L22",
        explanation:
          "When the account changes quickly, two fetches are in flight. If the earlier (slower) request resolves after the later one, its now-stale metrics overwrite the current account's data — the dashboard shows numbers for the wrong account with no error indication.",
        suggestion:
          "Track a request id (or AbortController) and ignore responses that are no longer current:\n```ts\nconst controller = new AbortController();\nfetchMetrics(accountId, { signal: controller.signal })\n  .then(data => { if (!controller.signal.aborted) setMetrics(data); });\nreturn () => controller.abort();\n```",
      },
      {
        id: "s2",
        severity: "major",
        category: "bug",
        title: "Interval not cleared on unmounted account switch path",
        file: "src/hooks/useMetrics.ts",
        line: "L41",
        explanation:
          "The cleanup clears the interval, but the refetch-on-account-change creates a second interval without clearing the first in the rapid-switch case (effect re-runs before cleanup in StrictMode double-invoke). Polling rate silently multiplies.",
        suggestion:
          "Keep a ref to the interval id and clear it at the start of the effect body before creating a new one, so exactly one interval exists at any time.",
      },
      {
        id: "s3",
        severity: "minor",
        category: "maintainability",
        title: "No error state for failed refreshes",
        file: "src/hooks/useMetrics.ts",
        line: "L30",
        explanation:
          "A failed background refresh is swallowed by `.catch(() => {})`. The UI keeps showing old numbers as if they were current — for a metrics dashboard that is a correctness problem, not just UX polish.",
        suggestion:
          "Store the last error and expose `error` + `lastUpdatedAt` from the hook so the component can show a 'stale since …' indicator.",
      },
      {
        id: "s4",
        severity: "nit",
        category: "architecture",
        title: "Polling belongs in a shared cache, not per-component",
        file: "src/hooks/useMetrics.ts",
        line: "L9",
        explanation:
          "Because each consumer polls independently, N widgets = N identical request streams. A tiny module-level cache keyed by account (or React Query/SWR) would deduplicate requests and keep all views consistent.",
        suggestion:
          "Consider migrating to React Query with `refetchInterval: 30_000` and a shared query key — deduplication and caching come free.",
      },
    ],
    trace: [
      {
        label: "Summarize PR intent & risk",
        model: "claude-haiku-4-5",
        inputTokens: 611,
        outputTokens: 268,
        latencyMs: 940,
        costUSD: 0.002,
        status: "sample",
      },
      {
        label: "Review 1",
        model: "claude-sonnet-4-5",
        inputTokens: 2980,
        outputTokens: 1044,
        latencyMs: 5200,
        costUSD: 0.0246,
        status: "sample",
      },
    ],
    skippedFiles: [],
    totalCostUSD: 0.0266,
    totalLatencyMs: 6140,
  },
};

export const SAMPLE_REVIEWS: SampleReview[] = [sampleRestApi, sampleReactHook];

export function getSample(id: string): SampleReview | undefined {
  return SAMPLE_REVIEWS.find((s) => s.id === id);
}
