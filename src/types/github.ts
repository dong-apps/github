export interface GitHubOwner {
  login: string;
  avatar_url: string;
  html_url: string;
  type: string;
}

export interface GitHubLicense {
  key: string;
  name: string;
  spdx_id: string | null;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  owner: GitHubOwner;
  html_url: string;
  description: string | null;
  fork: boolean;
  archived: boolean;
  disabled: boolean;
  homepage: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  watchers_count: number;
  size: number;
  default_branch: string;
  topics?: string[];
  license: GitHubLicense | null;
  created_at: string;
  updated_at: string;
  pushed_at: string;
  parent?: {
    full_name: string;
    html_url: string;
  };
}

export interface GitHubReleaseAsset {
  id: number;
  name: string;
  size: number;
  download_count: number;
  browser_download_url: string;
  content_type: string;
  updated_at: string;
}

export interface GitHubRelease {
  id: number;
  tag_name: string;
  name: string | null;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  html_url: string;
  published_at: string;
  assets: GitHubReleaseAsset[];
}

export interface GitHubCommit {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: {
      name: string;
      date: string;
    } | null;
  };
  author: {
    login: string;
    type: string;
    avatar_url: string;
  } | null;
}

export interface GitHubFork {
  id: number;
  full_name: string;
  html_url: string;
  owner: GitHubOwner;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  archived: boolean;
  default_branch: string;
  pushed_at: string;
  updated_at: string;
}

export interface ForkCompareResult {
  ahead_by: number;
  behind_by: number;
  status: string;
  html_url: string;
}

export interface GitHubSearchResponse {
  total_count: number;
  incomplete_results: boolean;
  items: GitHubRepo[];
}

export interface RateLimitInfo {
  limit: number;
  remaining: number;
  reset: number; // unix seconds
  authenticated: boolean;
}

export type VerdictLevel = 'healthy' | 'caution' | 'risk';

export type SignalStatus = 'good' | 'warn' | 'bad' | 'neutral';

export type SignalId =
  | 'activity'
  | 'archived'
  | 'releases'
  | 'license'
  | 'community'
  | 'commits';

export interface HealthSignal {
  id: SignalId;
  status: SignalStatus;
  points: number;
  maxPoints: number;
  meta?: Record<string, string | number | boolean>;
}

export interface ForkCandidate {
  fork: GitHubFork;
  isFresherThanUpstream: boolean;
  daysAheadOfUpstream: number;
}

export interface HealthReport {
  score: number;
  verdict: VerdictLevel;
  verdictReason:
    | 'archived'
    | 'archived_with_fork'
    | 'stale_with_fork'
    | 'stale'
    | 'slowing'
    | 'healthy';
  daysSinceLastPush: number;
  humanCommitsCount: number;
  totalRecentCommits: number;
  signals: HealthSignal[];
  activeForks: ForkCandidate[];
  fresherForksCount: number;
}

export interface InspectionResult {
  repo: GitHubRepo;
  latestRelease: GitHubRelease | null;
  recentCommits: GitHubCommit[];
  forks: GitHubFork[];
  health: HealthReport;
  fetchedAt: number;
  fromCache: boolean;
}

export type DetectedOS = 'windows' | 'macos' | 'linux' | 'android' | 'ios' | 'unknown';
export type DetectedArch = 'arm64' | 'x64' | 'x86' | 'unknown';

export interface UserPlatform {
  os: DetectedOS;
  arch: DetectedArch;
}

export interface ClassifiedAsset {
  asset: GitHubReleaseAsset;
  os: DetectedOS | 'universal' | 'other';
  arch: DetectedArch | 'universal';
  formatLabel: string;
  isChecksum: boolean;
  score: number;
}

export interface ReleaseMatchResult {
  recommended: ClassifiedAsset | null;
  sameOsAssets: ClassifiedAsset[];
  otherAssets: ClassifiedAsset[];
  checksumAssets: ClassifiedAsset[];
}

export type UpdatedWithinPreset = 'any' | '30d' | '90d' | '180d' | '365d';
export type StarsPreset = 'any' | '100+' | '500+' | '1000+' | '5000+' | '10000+' | 'rising';
export type LicensePreset = 'any' | 'mit' | 'apache-2.0' | 'gpl-3.0' | 'bsd-3-clause';
export type SortOption = 'best-match' | 'stars' | 'updated' | 'forks';
export type PlatformPreset = 'any' | 'macos' | 'windows' | 'linux' | 'docker' | 'web' | 'android';
export type CreatedWithinPreset = 'any' | '7d' | '30d' | '365d' | 'mature3y';
export type TrendingWindow = 'none' | 'today' | 'week' | 'month';

export interface DiscoverFilters {
  keyword: string;
  language: string;
  updatedWithin: UpdatedWithinPreset;
  stars: StarsPreset;
  license: LicensePreset;
  excludeArchived: boolean;
  sort: SortOption;
  // Discover v2 extensions
  platform: PlatformPreset;
  hasHomepageOnly: boolean;
  createdWithin: CreatedWithinPreset;
  minStars: string;
  maxStars: string;
  excludeKeywords: string;
  ownerFilter: string;
  topic: string;
  trendingWindow: TrendingWindow;
  alternativeTo: string;
}

export interface SavedSearchView {
  id: string;
  name: string;
  filters: DiscoverFilters;
  createdAt: number;
}

export interface RepoCollection {
  id: string;
  name: string;
  repos: Array<{
    fullName: string;
    description: string | null;
    language: string | null;
    stars: number;
    addedAt: number;
  }>;
  createdAt: number;
}

export interface AiTopSummaryItem {
  fullName: string;
  summary: string;
  bestFor: string;
}

export interface AiTopSummaryResult {
  headline: string;
  topPickFullName: string;
  topPickReason: string;
  items: AiTopSummaryItem[];
}

export interface RescueSuggestion {
  id: 'widenDate' | 'lowerStars' | 'clearLanguage' | 'clearPlatform' | 'clearExcludes';
  patch: Partial<DiscoverFilters>;
}

export interface GitHubIssueLabel {
  id: number;
  name: string;
  color: string;
}

export interface GitHubIssue {
  id: number;
  number: number;
  title: string;
  html_url: string;
  state: string;
  comments: number;
  created_at: string;
  updated_at: string;
  labels: GitHubIssueLabel[];
  reactions?: {
    total_count: number;
    '+1': number;
  };
}

export interface HistoryEntry {
  fullName: string;
  score: number;
  verdict: VerdictLevel;
  latestTag: string | null;
  language: string | null;
  stars: number;
  inspectedAt: number;
}

export interface WatchlistEntry {
  fullName: string;
  savedTag: string | null;
  latestTag: string | null;
  latestReleaseUrl: string | null;
  hasNewRelease: boolean;
  addedAt: number;
  lastCheckedAt: number | null;
}

export type AiProviderType = 'none' | 'gemini' | 'openai';

export interface AiConfig {
  provider: AiProviderType;
  apiKey: string;
  model?: string;
  baseUrl?: string;
}

export interface AiSearchPlan {
  filters: DiscoverFilters;
  query: string;
  engine: 'local' | 'llm';
  explanation: string;
  fallbackNotice?: string;
}

export interface GitHubTreeItem {
  path: string;
  mode: string;
  type: 'blob' | 'tree' | 'commit';
  sha: string;
  size?: number;
}

export interface GitHubTreeResponse {
  sha: string;
  truncated: boolean;
  tree: GitHubTreeItem[];
}
