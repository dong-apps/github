import type {
  ForkCompareResult,
  GitHubCommit,
  GitHubFork,
  GitHubIssue,
  GitHubRelease,
  GitHubRepo,
  GitHubSearchResponse,
  GitHubTreeResponse,
  InspectionResult,
  RateLimitInfo,
  SortOption,
} from '../types/github';
import { evaluateRepoHealth } from './healthEngine';

const API_BASE = 'https://api.github.com';
const PAT_STORAGE_KEY = 'repopulse_github_pat_v1';
const CACHE_PREFIX = 'repopulse_cache_v1:';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

type RateLimitListener = (info: RateLimitInfo) => void;
const rateLimitListeners = new Set<RateLimitListener>();

let lastRateLimit: RateLimitInfo | null = null;

export class GitHubApiError extends Error {
  status: number;
  isRateLimit: boolean;
  resetAt?: number;

  constructor(message: string, status: number, isRateLimit = false, resetAt?: number) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
    this.isRateLimit = isRateLimit;
    this.resetAt = resetAt;
  }
}

export function getStoredToken(): string {
  try {
    return localStorage.getItem(PAT_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function setStoredToken(token: string): void {
  try {
    const cleaned = token.trim();
    if (cleaned) {
      localStorage.setItem(PAT_STORAGE_KEY, cleaned);
    } else {
      localStorage.removeItem(PAT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function clearInspectionCache(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(CACHE_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore
  }
}

export function subscribeRateLimit(listener: RateLimitListener): () => void {
  rateLimitListeners.add(listener);
  if (lastRateLimit) {
    listener(lastRateLimit);
  }
  return () => {
    rateLimitListeners.delete(listener);
  };
}

export function getLastRateLimit(): RateLimitInfo | null {
  return lastRateLimit;
}

function updateRateLimitFromHeaders(headers: Headers, authenticated: boolean): void {
  const limit = Number(headers.get('x-ratelimit-limit'));
  const remaining = Number(headers.get('x-ratelimit-remaining'));
  const reset = Number(headers.get('x-ratelimit-reset'));
  if (!Number.isNaN(limit) && limit > 0 && !Number.isNaN(remaining)) {
    lastRateLimit = {
      limit,
      remaining,
      reset: Number.isNaN(reset) ? 0 : reset,
      authenticated,
    };
    rateLimitListeners.forEach((fn) => fn(lastRateLimit!));
  }
}

export function parseRepoInput(raw: string): { owner: string; repo: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Strip protocol & domain if a URL was pasted
  let normalized = trimmed
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/^(www\.)?github\.com\//i, '')
    .replace(/^git@github\.com:/i, '')
    .replace(/^\/+/, '');

  // Strip query string / hash
  normalized = normalized.split(/[?#]/)[0] ?? '';

  const parts = normalized.split('/').filter(Boolean);
  if (parts.length < 2) return null;

  const owner = parts[0].trim();
  const repo = parts[1].trim().replace(/\.git$/i, '');

  const validSegment = /^[A-Za-z0-9_.-]+$/;
  if (!validSegment.test(owner) || !validSegment.test(repo)) {
    return null;
  }

  // Reject GitHub reserved top-level non-repo pages
  const reservedOwners = new Set([
    'settings',
    'notifications',
    'explore',
    'topics',
    'trending',
    'collections',
    'events',
    'sponsors',
    'marketplace',
    'pricing',
    'features',
    'search',
    'login',
    'signup',
    'orgs',
  ]);
  if (reservedOwners.has(owner.toLowerCase())) {
    return null;
  }

  return { owner, repo };
}

function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { expiresAt: number; data: T };
    if (Date.now() > parsed.expiresAt) {
      localStorage.removeItem(CACHE_PREFIX + key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, data: T, ttlMs = CACHE_TTL_MS): void {
  try {
    localStorage.setItem(
      CACHE_PREFIX + key,
      JSON.stringify({ expiresAt: Date.now() + ttlMs, data }),
    );
  } catch {
    // Storage quota exceeded; ignore gracefully
  }
}

async function githubFetch<T>(path: string, allowNotFound = false): Promise<T | null> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { headers });
  updateRateLimitFromHeaders(res.headers, Boolean(token));

  if (allowNotFound && res.status === 404) {
    return null;
  }

  if (!res.ok) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    const reset = Number(res.headers.get('x-ratelimit-reset') ?? '0');
    const isRateLimit =
      res.status === 429 || (res.status === 403 && remaining === '0');

    let message = `GitHub API error (${res.status})`;
    try {
      const errBody = (await res.json()) as { message?: string };
      if (errBody?.message) message = errBody.message;
    } catch {
      // keep default message
    }

    throw new GitHubApiError(message, res.status, isRateLimit, reset || undefined);
  }

  return (await res.json()) as T;
}

export async function inspectRepository(
  owner: string,
  repoName: string,
  forceRefresh = false,
): Promise<InspectionResult> {
  const authTag = getStoredToken() ? 'auth' : 'anon';
  const cacheKey = `inspect:${authTag}:${owner.toLowerCase()}/${repoName.toLowerCase()}`;

  if (!forceRefresh) {
    const cached = readCache<InspectionResult>(cacheKey);
    if (cached) {
      return { ...cached, fromCache: true };
    }
  }

  const encoded = `${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`;

  // 4 parallel API requests keep unauthenticated usage fast and quota-friendly
  const repo = await githubFetch<GitHubRepo>(`/repos/${encoded}`);
  if (!repo) {
    throw new GitHubApiError('Repository not found', 404);
  }

  const [releasesResult, commitsResult, forksResult] = await Promise.allSettled([
    githubFetch<GitHubRelease[]>(`/repos/${encoded}/releases?per_page=5`, true),
    githubFetch<GitHubCommit[]>(`/repos/${encoded}/commits?per_page=10`, true),
    githubFetch<GitHubFork[]>(`/repos/${encoded}/forks?sort=pushed&per_page=10`, true),
  ]);

  const releases =
    releasesResult.status === 'fulfilled' && Array.isArray(releasesResult.value)
      ? releasesResult.value.filter((r) => !r.draft)
      : [];

  // Prefer the newest stable release; fall back to newest pre-release if only pre-releases exist
  const latestRelease =
    releases.find((r) => !r.prerelease) ?? releases[0] ?? null;

  const recentCommits =
    commitsResult.status === 'fulfilled' && Array.isArray(commitsResult.value)
      ? commitsResult.value
      : [];

  const forks =
    forksResult.status === 'fulfilled' && Array.isArray(forksResult.value)
      ? forksResult.value
      : [];

  const health = evaluateRepoHealth(repo, latestRelease, recentCommits, forks);

  const result: InspectionResult = {
    repo,
    latestRelease,
    recentCommits,
    forks,
    health,
    fetchedAt: Date.now(),
    fromCache: false,
  };

  writeCache(cacheKey, result);
  return result;
}

export async function compareForkWithUpstream(
  upstreamFullName: string,
  upstreamBranch: string,
  forkOwner: string,
  forkBranch: string,
): Promise<ForkCompareResult> {
  const cacheKey = `compare:${upstreamFullName}:${upstreamBranch}...${forkOwner}:${forkBranch}`;
  const cached = readCache<ForkCompareResult>(cacheKey);
  if (cached) return cached;

  const data = await githubFetch<ForkCompareResult>(
    `/repos/${upstreamFullName}/compare/${encodeURIComponent(upstreamBranch)}...${encodeURIComponent(forkOwner)}:${encodeURIComponent(forkBranch)}`,
  );
  if (!data) {
    throw new GitHubApiError('Comparison unavailable', 404);
  }

  writeCache(cacheKey, data, 10 * 60 * 1000);
  return data;
}

export async function searchRepositories(
  query: string,
  sort: SortOption,
  page = 1,
): Promise<GitHubSearchResponse> {
  const authTag = getStoredToken() ? 'auth' : 'anon';
  const cacheKey = `search:${authTag}:${sort}:${page}:${query}`;
  const cached = readCache<GitHubSearchResponse>(cacheKey);
  if (cached) return cached;

  const params = new URLSearchParams({
    q: query,
    per_page: '12',
    page: String(page),
  });
  if (sort !== 'best-match') {
    params.set('sort', sort);
    params.set('order', 'desc');
  }

  const data = await githubFetch<GitHubSearchResponse>(
    `/search/repositories?${params.toString()}`,
  );
  if (!data) {
    return { total_count: 0, incomplete_results: false, items: [] };
  }

  writeCache(cacheKey, data, 5 * 60 * 1000);
  return data;
}

interface GitHubIssueSearchResponse {
  total_count: number;
  items: GitHubIssue[];
}

export async function fetchTopUpvotedIssues(
  owner: string,
  repoName: string,
): Promise<GitHubIssue[]> {
  const authTag = getStoredToken() ? 'auth' : 'anon';
  const cacheKey = `top-issues:${authTag}:${owner.toLowerCase()}/${repoName.toLowerCase()}`;
  const cached = readCache<GitHubIssue[]>(cacheKey);
  if (cached) return cached;

  const q = `repo:${owner}/${repoName} is:issue is:open`;
  const params = new URLSearchParams({
    q,
    sort: 'reactions-+1',
    order: 'desc',
    per_page: '5',
  });

  const data = await githubFetch<GitHubIssueSearchResponse>(
    `/search/issues?${params.toString()}`,
  );
  const items = Array.isArray(data?.items) ? data.items : [];
  writeCache(cacheKey, items, 15 * 60 * 1000);
  return items;
}

export async function fetchLatestReleaseSummary(
  fullName: string,
): Promise<{ tag: string | null; url: string | null }> {
  const [owner, repo] = fullName.split('/');
  if (!owner || !repo) return { tag: null, url: null };
  const encoded = `${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const releases = await githubFetch<GitHubRelease[]>(
    `/repos/${encoded}/releases?per_page=3`,
    true,
  );
  if (!releases || releases.length === 0) {
    return { tag: null, url: null };
  }
  const latest = releases.find((r) => !r.draft && !r.prerelease) ?? releases.find((r) => !r.draft) ?? null;
  return latest ? { tag: latest.tag_name, url: latest.html_url } : { tag: null, url: null };
}

export async function fetchRepositoryTree(
  owner: string,
  repoName: string,
  branch: string,
): Promise<GitHubTreeResponse> {
  const authTag = getStoredToken() ? 'auth' : 'anon';
  const cacheKey = `tree:${authTag}:${owner.toLowerCase()}/${repoName.toLowerCase()}:${branch}`;
  const cached = readCache<GitHubTreeResponse>(cacheKey);
  if (cached) return cached;

  const encoded = `${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`;
  const data = await githubFetch<GitHubTreeResponse>(
    `/repos/${encoded}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
  );
  if (!data || !Array.isArray(data.tree)) {
    throw new GitHubApiError('Unable to load repository file tree', 404);
  }
  writeCache(cacheKey, data, 15 * 60 * 1000);
  return data;
}

export async function fetchRawFileBytes(
  owner: string,
  repoName: string,
  branch: string,
  filePath: string,
): Promise<Uint8Array> {
  const encodedPath = filePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

  const rawUrl = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/${encodeURIComponent(branch)}/${encodedPath}`;
  const rawRes = await fetch(rawUrl);
  if (rawRes.ok) {
    return new Uint8Array(await rawRes.arrayBuffer());
  }

  // Fallback for private repositories when user has provided a PAT
  const token = getStoredToken();
  if (token) {
    const apiRes = await fetch(
      `${API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`,
      {
        headers: {
          Accept: 'application/vnd.github.raw+json',
          Authorization: `Bearer ${token}`,
          'X-GitHub-Api-Version': '2022-11-28',
        },
      },
    );
    updateRateLimitFromHeaders(apiRes.headers, true);
    if (apiRes.ok) {
      return new Uint8Array(await apiRes.arrayBuffer());
    }
  }

  throw new GitHubApiError(`Failed to fetch ${filePath}`, rawRes.status);
}
