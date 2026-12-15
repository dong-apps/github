import type {
  DiscoverFilters,
  GitHubRepo,
  RepoCollection,
  SavedSearchView,
} from '../types/github';
import { getHistory } from './userLists';
import { DEFAULT_DISCOVER_FILTERS } from './searchQuery';

const DISMISSED_KEY = 'repopulse_dismissed_v1';
const SAVED_SEARCHES_KEY = 'repopulse_saved_searches_v1';
const COLLECTIONS_KEY = 'repopulse_collections_v1';
const SIGNALS_KEY = 'repopulse_taste_signals_v1';
const TRANSLATION_CACHE_KEY = 'repopulse_desc_translations_v1';

interface TasteSignals {
  languages: Record<string, number>;
  topics: Record<string, number>;
}

// #15 Dismissed ("Not Interested") repos
export function getDismissedRepos(): string[] {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

export function dismissRepo(fullName: string): string[] {
  const current = getDismissedRepos();
  const key = fullName.toLowerCase();
  if (current.some((x) => x.toLowerCase() === key)) return current;
  const next = [fullName, ...current].slice(0, 200);
  try {
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function restoreDismissedRepo(fullName: string): string[] {
  const key = fullName.toLowerCase();
  const next = getDismissedRepos().filter((x) => x.toLowerCase() !== key);
  try {
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearDismissedRepos(): string[] {
  try {
    localStorage.removeItem(DISMISSED_KEY);
  } catch {
    // ignore
  }
  return [];
}

// #26 Saved Searches
export function getSavedSearches(): SavedSearchView[] {
  try {
    const raw = localStorage.getItem(SAVED_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedSearchView[]) : [];
  } catch {
    return [];
  }
}

export function saveSearchView(name: string, filters: DiscoverFilters): SavedSearchView[] {
  const trimmed = name.trim();
  if (!trimmed) return getSavedSearches();
  const entry: SavedSearchView = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: trimmed.slice(0, 48),
    filters: { ...filters },
    createdAt: Date.now(),
  };
  const next = [entry, ...getSavedSearches()].slice(0, 20);
  try {
    localStorage.setItem(SAVED_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function deleteSavedSearch(id: string): SavedSearchView[] {
  const next = getSavedSearches().filter((s) => s.id !== id);
  try {
    localStorage.setItem(SAVED_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

// #27 Local Collections (Folders)
export function getCollections(): RepoCollection[] {
  try {
    const raw = localStorage.getItem(COLLECTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RepoCollection[]) : [];
  } catch {
    return [];
  }
}

function writeCollections(cols: RepoCollection[]): RepoCollection[] {
  try {
    localStorage.setItem(COLLECTIONS_KEY, JSON.stringify(cols));
  } catch {
    // ignore
  }
  return cols;
}

export function createCollection(name: string): RepoCollection[] {
  const trimmed = name.trim();
  if (!trimmed) return getCollections();
  const col: RepoCollection = {
    id: `col-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: trimmed.slice(0, 40),
    repos: [],
    createdAt: Date.now(),
  };
  return writeCollections([col, ...getCollections()].slice(0, 20));
}

export function deleteCollection(id: string): RepoCollection[] {
  return writeCollections(getCollections().filter((c) => c.id !== id));
}

export function toggleRepoInCollection(
  collectionId: string,
  repo: Pick<GitHubRepo, 'full_name' | 'description' | 'language' | 'stargazers_count'>,
): RepoCollection[] {
  const cols = getCollections();
  const key = repo.full_name.toLowerCase();
  const next = cols.map((col) => {
    if (col.id !== collectionId) return col;
    const exists = col.repos.some((r) => r.fullName.toLowerCase() === key);
    if (exists) {
      return {
        ...col,
        repos: col.repos.filter((r) => r.fullName.toLowerCase() !== key),
      };
    }
    return {
      ...col,
      repos: [
        {
          fullName: repo.full_name,
          description: repo.description,
          language: repo.language,
          stars: repo.stargazers_count,
          addedAt: Date.now(),
        },
        ...col.repos,
      ],
    };
  });
  return writeCollections(next);
}

export function exportCollectionsJson(): string {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      collections: getCollections(),
      savedSearches: getSavedSearches(),
    },
    null,
    2,
  );
}

export function importCollectionsJson(rawJson: string): {
  collections: RepoCollection[];
  savedSearches: SavedSearchView[];
} {
  const parsed = JSON.parse(rawJson) as {
    collections?: RepoCollection[];
    savedSearches?: SavedSearchView[];
  };
  let nextCols = getCollections();
  if (Array.isArray(parsed.collections)) {
    const existingIds = new Set(nextCols.map((c) => c.id));
    const merged = [
      ...parsed.collections.filter((c) => c && typeof c.name === 'string' && !existingIds.has(c.id)),
      ...nextCols,
    ].slice(0, 20);
    nextCols = writeCollections(merged);
  }
  let nextSaved = getSavedSearches();
  if (Array.isArray(parsed.savedSearches)) {
    const existingIds = new Set(nextSaved.map((s) => s.id));
    const merged = [
      ...parsed.savedSearches.filter((s) => s && typeof s.name === 'string' && !existingIds.has(s.id)),
      ...nextSaved,
    ].slice(0, 20);
    try {
      localStorage.setItem(SAVED_SEARCHES_KEY, JSON.stringify(merged));
    } catch {
      // ignore
    }
    nextSaved = merged;
  }
  return { collections: nextCols, savedSearches: nextSaved };
}

// #03 Local Taste Signals -> "For You" Recommender
function readSignals(): TasteSignals {
  try {
    const raw = localStorage.getItem(SIGNALS_KEY);
    if (!raw) return { languages: {}, topics: {} };
    const parsed = JSON.parse(raw) as Partial<TasteSignals>;
    return {
      languages: parsed.languages ?? {},
      topics: parsed.topics ?? {},
    };
  } catch {
    return { languages: {}, topics: {} };
  }
}

export function recordTasteSignal(repo: Pick<GitHubRepo, 'language' | 'topics'>): void {
  const sig = readSignals();
  if (repo.language) {
    sig.languages[repo.language] = (sig.languages[repo.language] ?? 0) + 1;
  }
  for (const topic of (repo.topics ?? []).slice(0, 5)) {
    sig.topics[topic] = (sig.topics[topic] ?? 0) + 1;
  }
  try {
    localStorage.setItem(SIGNALS_KEY, JSON.stringify(sig));
  } catch {
    // ignore
  }
}

export function buildForYouFilters(): {
  filters: DiscoverFilters;
  topLanguage: string;
  topTopics: string[];
  hasSignals: boolean;
} {
  const sig = readSignals();
  const langCounts: Record<string, number> = { ...sig.languages };
  const topicCounts: Record<string, number> = { ...sig.topics };

  // Also mine inspected history & saved collections automatically
  for (const h of getHistory()) {
    if (h.language) {
      langCounts[h.language] = (langCounts[h.language] ?? 0) + 2;
    }
  }
  for (const col of getCollections()) {
    for (const r of col.repos) {
      if (r.language) {
        langCounts[r.language] = (langCounts[r.language] ?? 0) + 3;
      }
    }
  }

  const topLanguage =
    Object.entries(langCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  const topTopics = Object.entries(topicCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([t]) => t);

  const hasSignals = Boolean(topLanguage || topTopics.length > 0);
  const filters: DiscoverFilters = {
    ...DEFAULT_DISCOVER_FILTERS,
    language: topLanguage,
    keyword: topTopics.length > 0 ? topTopics.join(' OR ') : 'open-source tool',
    updatedWithin: '90d',
    stars: 'rising',
    excludeArchived: true,
    sort: 'stars',
  };

  return { filters, topLanguage, topTopics, hasSignals };
}

// #30 Local Description Translation Cache
export function getCachedTranslations(locale: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(`${TRANSLATION_CACHE_KEY}:${locale}`);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

export function saveCachedTranslations(
  locale: string,
  entries: Record<string, string>,
): void {
  try {
    const merged = { ...getCachedTranslations(locale), ...entries };
    // Keep cache compact (max 150 descriptions per locale)
    const keys = Object.keys(merged);
    if (keys.length > 150) {
      for (const k of keys.slice(0, keys.length - 150)) {
        delete merged[k];
      }
    }
    localStorage.setItem(`${TRANSLATION_CACHE_KEY}:${locale}`, JSON.stringify(merged));
  } catch {
    // ignore
  }
}
