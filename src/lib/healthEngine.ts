import type {
  ForkCandidate,
  GitHubCommit,
  GitHubFork,
  GitHubRelease,
  GitHubRepo,
  HealthReport,
  HealthSignal,
  VerdictLevel,
} from '../types/github';

const DAY_MS = 24 * 60 * 60 * 1000;

const BOT_PATTERNS = [
  /\[bot\]$/i,
  /^dependabot/i,
  /^renovate/i,
  /^github-actions/i,
  /^mergify/i,
  /^snyk-bot/i,
  /^pre-commit-ci/i,
];

export function isBotCommit(commit: GitHubCommit): boolean {
  const login = commit.author?.login ?? '';
  const authorName = commit.commit.author?.name ?? '';
  const type = commit.author?.type ?? '';
  if (type.toLowerCase() === 'bot') return true;
  return BOT_PATTERNS.some((re) => re.test(login) || re.test(authorName));
}

export function daysBetween(isoDate: string, nowMs = Date.now()): number {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return 9999;
  return Math.max(0, Math.floor((nowMs - ts) / DAY_MS));
}

export function rankActiveForks(
  repo: GitHubRepo,
  forks: GitHubFork[],
  nowMs = Date.now(),
): ForkCandidate[] {
  const upstreamPushMs = Date.parse(repo.pushed_at);

  return forks
    .filter((fork) => !fork.archived && fork.full_name !== repo.full_name)
    .map((fork) => {
      const forkPushMs = Date.parse(fork.pushed_at);
      const diffDays =
        !Number.isNaN(forkPushMs) && !Number.isNaN(upstreamPushMs)
          ? Math.floor((forkPushMs - upstreamPushMs) / DAY_MS)
          : 0;
      const isFresherThanUpstream = diffDays >= 1;
      return {
        fork,
        isFresherThanUpstream,
        daysAheadOfUpstream: Math.max(0, diffDays),
      };
    })
    .filter((candidate) => {
      const forkAge = daysBetween(candidate.fork.pushed_at, nowMs);
      // Keep forks that are newer than upstream, or reasonably active / starred
      return (
        candidate.isFresherThanUpstream ||
        candidate.fork.stargazers_count >= 5 ||
        forkAge <= 90
      );
    })
    .sort((a, b) => {
      if (a.isFresherThanUpstream !== b.isFresherThanUpstream) {
        return a.isFresherThanUpstream ? -1 : 1;
      }
      const starDiff = b.fork.stargazers_count - a.fork.stargazers_count;
      if (Math.abs(starDiff) >= 5) return starDiff;
      return Date.parse(b.fork.pushed_at) - Date.parse(a.fork.pushed_at);
    })
    .slice(0, 6);
}

export function evaluateRepoHealth(
  repo: GitHubRepo,
  latestRelease: GitHubRelease | null,
  recentCommits: GitHubCommit[],
  forks: GitHubFork[],
  nowMs = Date.now(),
): HealthReport {
  const daysSinceLastPush = daysBetween(repo.pushed_at, nowMs);
  const activeForks = rankActiveForks(repo, forks, nowMs);
  const fresherForksCount = activeForks.filter((f) => f.isFresherThanUpstream).length;

  const totalRecentCommits = recentCommits.length;
  const humanCommitsCount = recentCommits.filter((c) => !isBotCommit(c)).length;

  const signals: HealthSignal[] = [];

  // 1. Archived / Disabled signal
  if (repo.archived || repo.disabled) {
    signals.push({
      id: 'archived',
      status: 'bad',
      points: 0,
      maxPoints: 0,
    });
  }

  // 2. Push recency (35 pts)
  let activityPoints = 0;
  let activityStatus: HealthSignal['status'] = 'bad';
  if (daysSinceLastPush <= 30) {
    activityPoints = 35;
    activityStatus = 'good';
  } else if (daysSinceLastPush <= 90) {
    activityPoints = 28;
    activityStatus = 'good';
  } else if (daysSinceLastPush <= 180) {
    activityPoints = 18;
    activityStatus = 'warn';
  } else if (daysSinceLastPush <= 365) {
    activityPoints = 9;
    activityStatus = 'warn';
  } else {
    activityPoints = 0;
    activityStatus = 'bad';
  }
  signals.push({
    id: 'activity',
    status: activityStatus,
    points: activityPoints,
    maxPoints: 35,
    meta: { days: daysSinceLastPush },
  });

  // 3. Releases (20 pts)
  let releasePoints = 6;
  let releaseStatus: HealthSignal['status'] = 'neutral';
  if (latestRelease) {
    const releaseDays = daysBetween(latestRelease.published_at, nowMs);
    if (releaseDays <= 180) {
      releasePoints = 20;
      releaseStatus = 'good';
    } else if (releaseDays <= 365) {
      releasePoints = 14;
      releaseStatus = 'warn';
    } else {
      releasePoints = 8;
      releaseStatus = 'warn';
    }
    signals.push({
      id: 'releases',
      status: releaseStatus,
      points: releasePoints,
      maxPoints: 20,
      meta: { tag: latestRelease.tag_name, days: releaseDays },
    });
  } else {
    signals.push({
      id: 'releases',
      status: releaseStatus,
      points: releasePoints,
      maxPoints: 20,
      meta: { hasRelease: false },
    });
  }

  // 4. License (15 pts)
  const hasLicense = Boolean(
    repo.license && repo.license.spdx_id && repo.license.spdx_id !== 'NOASSERTION',
  );
  const licensePoints = hasLicense ? 15 : 0;
  signals.push({
    id: 'license',
    status: hasLicense ? 'good' : 'warn',
    points: licensePoints,
    maxPoints: 15,
    meta: {
      name: hasLicense ? (repo.license?.spdx_id ?? repo.license?.name ?? '') : 'NONE',
    },
  });

  // 5. Community adoption (20 pts)
  const stars = repo.stargazers_count;
  let communityPoints = 4;
  let communityStatus: HealthSignal['status'] = 'neutral';
  if (stars >= 5000) {
    communityPoints = 20;
    communityStatus = 'good';
  } else if (stars >= 1000) {
    communityPoints = 17;
    communityStatus = 'good';
  } else if (stars >= 200) {
    communityPoints = 13;
    communityStatus = 'good';
  } else if (stars >= 50) {
    communityPoints = 9;
    communityStatus = 'neutral';
  }
  signals.push({
    id: 'community',
    status: communityStatus,
    points: communityPoints,
    maxPoints: 20,
    meta: { stars, forks: repo.forks_count },
  });

  // 6. Recent human commits (10 pts)
  let commitPoints = 0;
  let commitStatus: HealthSignal['status'] = 'neutral';
  if (totalRecentCommits > 0) {
    const humanRatio = humanCommitsCount / totalRecentCommits;
    if (humanRatio >= 0.5) {
      commitPoints = 10;
      commitStatus = 'good';
    } else if (humanCommitsCount > 0) {
      commitPoints = 6;
      commitStatus = 'warn';
    } else {
      commitPoints = 2;
      commitStatus = 'warn';
    }
  }
  signals.push({
    id: 'commits',
    status: commitStatus,
    points: commitPoints,
    maxPoints: 10,
    meta: { human: humanCommitsCount, total: totalRecentCommits },
  });

  let score =
    activityPoints + releasePoints + licensePoints + communityPoints + commitPoints;

  let verdict: VerdictLevel = 'healthy';
  let verdictReason: HealthReport['verdictReason'] = 'healthy';

  if (repo.archived || repo.disabled) {
    score = Math.min(score, 20);
    verdict = 'risk';
    verdictReason = fresherForksCount > 0 ? 'archived_with_fork' : 'archived';
  } else if (daysSinceLastPush > 365) {
    score = Math.min(score, 48);
    verdict = fresherForksCount > 0 ? 'caution' : 'risk';
    verdictReason = fresherForksCount > 0 ? 'stale_with_fork' : 'stale';
  } else if (score >= 70 && daysSinceLastPush <= 180) {
    verdict = 'healthy';
    verdictReason = 'healthy';
  } else {
    verdict = 'caution';
    verdictReason = daysSinceLastPush > 180 && fresherForksCount > 0
      ? 'stale_with_fork'
      : 'slowing';
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    verdict,
    verdictReason,
    daysSinceLastPush,
    humanCommitsCount,
    totalRecentCommits,
    signals,
    activeForks,
    fresherForksCount,
  };
}
