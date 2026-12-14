import type { HistoryEntry, InspectionResult, WatchlistEntry } from '../types/github';

const HISTORY_KEY = 'repopulse_history_v1';
const WATCHLIST_KEY = 'repopulse_watchlist_v1';
const MAX_HISTORY = 12;

export function getHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function recordHistory(result: InspectionResult): HistoryEntry[] {
  const entry: HistoryEntry = {
    fullName: result.repo.full_name,
    score: result.health.score,
    verdict: result.health.verdict,
    latestTag: result.latestRelease?.tag_name ?? null,
    language: result.repo.language,
    stars: result.repo.stargazers_count,
    inspectedAt: Date.now(),
  };
  const existing = getHistory().filter(
    (item) => item.fullName.toLowerCase() !== entry.fullName.toLowerCase(),
  );
  const next = [entry, ...existing].slice(0, MAX_HISTORY);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}

export function getWatchlist(): WatchlistEntry[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WatchlistEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveWatchlist(entries: WatchlistEntry[]): WatchlistEntry[] {
  try {
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(entries));
  } catch {
    // ignore
  }
  return entries;
}

export function isWatched(fullName: string, list = getWatchlist()): boolean {
  return list.some((w) => w.fullName.toLowerCase() === fullName.toLowerCase());
}

export function toggleWatchRepo(result: InspectionResult): {
  list: WatchlistEntry[];
  watched: boolean;
} {
  const current = getWatchlist();
  const key = result.repo.full_name.toLowerCase();
  const exists = current.some((w) => w.fullName.toLowerCase() === key);

  if (exists) {
    const next = saveWatchlist(current.filter((w) => w.fullName.toLowerCase() !== key));
    return { list: next, watched: false };
  }

  const tag = result.latestRelease?.tag_name ?? null;
  const entry: WatchlistEntry = {
    fullName: result.repo.full_name,
    savedTag: tag,
    latestTag: tag,
    latestReleaseUrl: result.latestRelease?.html_url ?? null,
    hasNewRelease: false,
    addedAt: Date.now(),
    lastCheckedAt: Date.now(),
  };
  const next = saveWatchlist([entry, ...current]);
  return { list: next, watched: true };
}

export function acknowledgeWatchUpdate(fullName: string, currentTag: string | null): WatchlistEntry[] {
  const current = getWatchlist();
  const key = fullName.toLowerCase();
  const next = current.map((item) => {
    if (item.fullName.toLowerCase() !== key) return item;
    return {
      ...item,
      savedTag: currentTag ?? item.latestTag ?? item.savedTag,
      latestTag: currentTag ?? item.latestTag,
      hasNewRelease: false,
      lastCheckedAt: Date.now(),
    };
  });
  return saveWatchlist(next);
}

export function removeWatchRepo(fullName: string): WatchlistEntry[] {
  const key = fullName.toLowerCase();
  return saveWatchlist(getWatchlist().filter((w) => w.fullName.toLowerCase() !== key));
}
