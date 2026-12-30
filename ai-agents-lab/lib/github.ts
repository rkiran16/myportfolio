/**
 * Fetches a public GitHub pull request and prepares a size-capped,
 * noise-filtered diff for review.
 */

export interface PRFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch: string;
}

export interface PRBundle {
  title: string;
  author: string;
  url: string;
  body: string;
  files: PRFile[];
  skipped: string[];
  additions: number;
  deletions: number;
}

const MAX_FILES = 25;
const MAX_PATCH_CHARS = 8_000;
const MAX_TOTAL_CHARS = 60_000;

const SKIP_PATTERNS: RegExp[] = [
  /(^|\/)package-lock\.json$/,
  /(^|\/)yarn\.lock$/,
  /(^|\/)pnpm-lock\.yaml$/,
  /\.lock$/,
  /\.min\.(js|css)$/,
  /(^|\/)dist\//,
  /\.generated\./,
  /\.(png|jpg|jpeg|gif|svg|ico|woff2?|ttf|eot|pdf|zip)$/i,
];

export function parsePRUrl(raw: string): { owner: string; repo: string; number: number } | null {
  const match = raw
    .trim()
    .match(/github\.com\/([^/\s]+)\/([^/\s]+)\/pull\/(\d+)/);
  if (!match) return null;
  return { owner: match[1], repo: match[2], number: Number(match[3]) };
}

function ghHeaders(): HeadersInit {
  const headers: HeadersInit = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "ai-agents-lab-pr-review",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

async function ghFetch(path: string): Promise<unknown> {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: ghHeaders(),
    signal: AbortSignal.timeout(20_000),
  });
  if (res.status === 404) {
    throw new Error(
      "Pull request not found. Live mode only supports public repositories — private repos return 404 from the GitHub API without a token.",
    );
  }
  if (res.status === 403) {
    throw new Error(
      "GitHub API rate limit reached. Unauthenticated requests allow 60/hour — add a GITHUB_TOKEN to raise it, or try one of the sample PRs.",
    );
  }
  if (!res.ok) {
    throw new Error(`GitHub API request failed (${res.status}). Please try again.`);
  }
  return res.json();
}

interface GhPR {
  title: string;
  body: string | null;
  html_url: string;
  user?: { login?: string };
  additions: number;
  deletions: number;
  changed_files: number;
}

interface GhFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch?: string;
}

export async function fetchPR(prUrl: string): Promise<PRBundle> {
  const parsed = parsePRUrl(prUrl);
  if (!parsed) {
    throw new Error(
      "That doesn't look like a GitHub PR URL. Expected something like https://github.com/owner/repo/pull/123",
    );
  }
  const base = `/repos/${parsed.owner}/${parsed.repo}/pulls/${parsed.number}`;
  const [prRaw, filesRaw] = await Promise.all([ghFetch(base), ghFetch(`${base}/files?per_page=100`)]);

  const pr = prRaw as GhPR;
  const allFiles = filesRaw as GhFile[];

  const files: PRFile[] = [];
  const skipped: string[] = [];
  let totalChars = 0;

  for (const f of allFiles) {
    if (SKIP_PATTERNS.some((re) => re.test(f.filename))) {
      skipped.push(`${f.filename} (generated/lockfile/binary)`);
      continue;
    }
    if (!f.patch) {
      skipped.push(`${f.filename} (no diff available)`);
      continue;
    }
    if (files.length >= MAX_FILES) {
      skipped.push(`${f.filename} (over ${MAX_FILES}-file review cap)`);
      continue;
    }
    const patch = f.patch.slice(0, MAX_PATCH_CHARS);
    if (totalChars + patch.length > MAX_TOTAL_CHARS) {
      skipped.push(`${f.filename} (over total diff size cap)`);
      continue;
    }
    totalChars += patch.length;
    files.push({
      filename: f.filename,
      status: f.status,
      additions: f.additions,
      deletions: f.deletions,
      patch,
    });
  }

  return {
    title: pr.title,
    author: pr.user?.login ?? "unknown",
    url: pr.html_url,
    body: (pr.body ?? "").slice(0, 4_000),
    files,
    skipped,
    additions: pr.additions,
    deletions: pr.deletions,
  };
}
