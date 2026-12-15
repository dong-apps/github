import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bookmark,
  Bot,
  Check,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  EyeOff,
  FolderPlus,
  GitFork,
  Globe,
  Languages,
  LayoutGrid,
  Link2,
  Loader2,
  RotateCcw,
  Scale,
  Search,
  Settings2,
  Sparkles,
  Star,
  Table2,
  Terminal,
  X,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type {
  AiSearchPlan,
  AiTopSummaryResult,
  DiscoverFilters,
  GitHubRepo,
  LicensePreset,
  RepoCollection,
  SavedSearchView,
  SortOption,
  StarsPreset,
  UpdatedWithinPreset,
} from '../types/github';
import {
  buildGitHubSearchQuery,
  computeRescueSuggestions,
  decodeFiltersFromSearchParams,
  DEFAULT_DISCOVER_FILTERS,
  encodeFiltersToSearchParams,
  POPULAR_LANGUAGES,
} from '../lib/searchQuery';
import { buildSimilarRepoFilters } from '../lib/discoverCatalog';
import { GitHubApiError, searchRepositories } from '../lib/githubApi';
import {
  hasActiveAiKey,
  planFollowUpWithAi,
  planSearchWithAi,
  summarizeTopResultsWithAi,
  translateDescriptionsWithAi,
} from '../lib/aiSearch';
import {
  dismissRepo,
  getCachedTranslations,
  getCollections,
  getDismissedRepos,
  getSavedSearches,
  recordTasteSignal,
  saveCachedTranslations,
  toggleRepoInCollection,
} from '../lib/discoverStorage';
import { getHistory } from '../lib/userLists';
import { formatCompactNumber, formatRelativeDate } from '../lib/formatters';
import { DiscoverShelvesBar } from './DiscoverShelvesBar';
import { DiscoverMoreFilters } from './DiscoverMoreFilters';
import { ComparePkModal } from './ComparePkModal';
import { CollectionsModal } from './CollectionsModal';
import { DiscoverResultsTable } from './DiscoverResultsTable';

interface DiscoverViewProps {
  initialFilters?: DiscoverFilters | null;
  onInspectRepo: (fullName: string) => void;
  onOpenTokenModal: (tab?: 'github' | 'ai') => void;
  hasAiKey?: boolean;
}

export function DiscoverView({
  initialFilters = null,
  onInspectRepo,
  onOpenTokenModal,
  hasAiKey = hasActiveAiKey(),
}: DiscoverViewProps) {
  const { t, locale } = useI18n();

  const resolvedInitial = useMemo<DiscoverFilters>(() => {
    if (initialFilters) return initialFilters;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('tab') === 'discover') {
        return decodeFiltersFromSearchParams(params);
      }
    }
    return DEFAULT_DISCOVER_FILTERS;
  }, [initialFilters]);

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiThinking, setAiThinking] = useState(false);
  const [aiPlan, setAiPlan] = useState<AiSearchPlan | null>(null);
  const [followUpInput, setFollowUpInput] = useState('');
  const [followUpLoading, setFollowUpLoading] = useState(false);

  const [filters, setFilters] = useState<DiscoverFilters>(resolvedInitial);
  const [appliedFilters, setAppliedFilters] = useState<DiscoverFilters>(resolvedInitial);
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<GitHubRepo[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [error, setError] = useState<{ message: string; isRateLimit: boolean } | null>(null);

  const [copiedQuery, setCopiedQuery] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCloneId, setCopiedCloneId] = useState<number | null>(null);

  // #15 Dismissed + Seen, #17 PK compare, #26 Saved Searches, #27 Collections
  const [dismissed, setDismissed] = useState<string[]>(() => getDismissedRepos());
  const [savedSearches, setSavedSearches] = useState<SavedSearchView[]>(() => getSavedSearches());
  const [collections, setCollections] = useState<RepoCollection[]>(() => getCollections());
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [selectedForPk, setSelectedForPk] = useState<string[]>([]);
  const [pkOpen, setPkOpen] = useState(false);
  const [colPickerRepoId, setColPickerRepoId] = useState<number | null>(null);

  // #23 AI Top-10 Comparison Summary & #30 Description Translations
  const [aiSummary, setAiSummary] = useState<AiTopSummaryResult | null>(null);
  const [aiSummarizing, setAiSummarizing] = useState(false);
  const [aiSummaryError, setAiSummaryError] = useState<string | null>(null);
  const [translations, setTranslations] = useState<Record<string, string>>(() =>
    getCachedTranslations(locale),
  );
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    setTranslations(getCachedTranslations(locale));
  }, [locale]);

  // Sync external initialFilters (e.g. "Find Similar" triggered from InspectView)
  useEffect(() => {
    if (initialFilters) {
      setFilters(initialFilters);
      setAppliedFilters(initialFilters);
      setPage(1);
    }
  }, [initialFilters]);

  const seenSet = useMemo(() => {
    return new Set(getHistory().map((h) => h.fullName.toLowerCase()));
  }, [items]);

  const dismissedSet = useMemo(() => {
    return new Set(dismissed.map((d) => d.toLowerCase()));
  }, [dismissed]);

  const generatedQuery = useMemo(() => buildGitHubSearchQuery(filters), [filters]);
  const appliedQuery = useMemo(() => buildGitHubSearchQuery(appliedFilters), [appliedFilters]);

  // #28 Keep URL query parameters cleanly synced with applied filters
  const syncUrlParams = useCallback((nextFilters: DiscoverFilters) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const encoded = encodeFiltersToSearchParams(nextFilters);
    url.search = encoded.toString();
    window.history.replaceState(null, '', url.toString());
  }, []);

  const executeSearch = useCallback(
    async (queryStr: string, sort: SortOption, targetPage: number) => {
      setLoading(true);
      setError(null);
      setAiSummary(null);
      setAiSummaryError(null);
      try {
        const res = await searchRepositories(queryStr, sort, targetPage);
        setItems(res.items);
        setTotalCount(res.total_count);
      } catch (err) {
        setItems([]);
        if (err instanceof GitHubApiError) {
          setError({
            message: err.isRateLimit ? t('errorRateLimit') : err.message || t('errorGeneric'),
            isRateLimit: err.isRateLimit,
          });
        } else {
          setError({ message: t('errorGeneric'), isRateLimit: false });
        }
      } finally {
        setLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    syncUrlParams(appliedFilters);
    void executeSearch(appliedQuery, appliedFilters.sort, page);
  }, [appliedFilters, appliedQuery, page, executeSearch, syncUrlParams]);

  // Filter out #15 dismissed repos and apply #12 hasHomepageOnly
  const visibleItems = useMemo(() => {
    return items.filter((repo) => {
      if (dismissedSet.has(repo.full_name.toLowerCase())) return false;
      if (appliedFilters.hasHomepageOnly && !repo.homepage?.trim()) return false;
      return true;
    });
  }, [items, dismissedSet, appliedFilters.hasHomepageOnly]);

  const rescueSuggestions = useMemo(() => {
    if (loading || error || visibleItems.length >= 3) return [];
    return computeRescueSuggestions(appliedFilters);
  }, [loading, error, visibleItems.length, appliedFilters]);

  const applyNewFilters = (next: DiscoverFilters) => {
    setFilters(next);
    setPage(1);
    setAppliedFilters(next);
  };

  const handleApply = (e?: React.FormEvent) => {
    e?.preventDefault();
    setPage(1);
    setAppliedFilters(filters);
  };

  const handleReset = () => {
    setAiPrompt('');
    setAiPlan(null);
    setFollowUpInput('');
    applyNewFilters(DEFAULT_DISCOVER_FILTERS);
  };

  const handleAiSearch = async (promptOverride?: string) => {
    const raw = (promptOverride ?? aiPrompt).trim();
    if (!raw || aiThinking) return;
    if (promptOverride !== undefined) setAiPrompt(raw);
    setAiThinking(true);
    try {
      const plan = await planSearchWithAi(raw);
      setAiPlan(plan);
      applyNewFilters(plan.filters);
    } finally {
      setAiThinking(false);
    }
  };

  // #24 Incremental follow-up tweak
  const handleFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = followUpInput.trim();
    if (!raw || followUpLoading) return;
    setFollowUpLoading(true);
    try {
      const plan = await planFollowUpWithAi(appliedFilters, raw);
      setAiPlan(plan);
      setFollowUpInput('');
      applyNewFilters(plan.filters);
    } finally {
      setFollowUpLoading(false);
    }
  };

  // #23 AI Top-10 Summary (BYOK)
  const handleSummarizeTop = async () => {
    if (!hasAiKey) {
      onOpenTokenModal('ai');
      return;
    }
    if (visibleItems.length === 0 || aiSummarizing) return;
    setAiSummarizing(true);
    setAiSummaryError(null);
    try {
      const summary = await summarizeTopResultsWithAi(visibleItems, locale, aiPrompt || appliedFilters.keyword);
      setAiSummary(summary);
    } catch (err) {
      setAiSummaryError(err instanceof Error ? err.message : t('errorGeneric'));
    } finally {
      setAiSummarizing(false);
    }
  };

  // #30 Translate visible descriptions (BYOK batch) or open Google Translate fallback
  const handleTranslateAll = async () => {
    if (!hasAiKey) {
      onOpenTokenModal('ai');
      return;
    }
    const toTranslate = visibleItems
      .filter((r) => r.description && !translations[r.full_name])
      .map((r) => ({ fullName: r.full_name, description: r.description! }));
    if (toTranslate.length === 0 || translating) return;
    setTranslating(true);
    try {
      const map = await translateDescriptionsWithAi(toTranslate, locale);
      saveCachedTranslations(locale, map);
      setTranslations((prev) => ({ ...prev, ...map }));
    } catch {
      // keep existing descriptions on error
    } finally {
      setTranslating(false);
    }
  };

  const handleTogglePk = (fullName: string) => {
    setSelectedForPk((prev) => {
      if (prev.includes(fullName)) return prev.filter((x) => x !== fullName);
      if (prev.length >= 3) return prev;
      return [...prev, fullName];
    });
  };

  const handleCopyQuery = async () => {
    try {
      await navigator.clipboard.writeText(generatedQuery);
      setCopiedQuery(true);
      setTimeout(() => setCopiedQuery(false), 1600);
    } catch {
      // ignore
    }
  };

  // #28 Share current filtered URL
  const handleShareFilterUrl = async () => {
    try {
      const url = new URL(window.location.href);
      url.search = encodeFiltersToSearchParams(appliedFilters).toString();
      await navigator.clipboard.writeText(url.toString());
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyClone = async (repo: GitHubRepo) => {
    try {
      await navigator.clipboard.writeText(`git clone ${repo.html_url}.git`);
      setCopiedCloneId(repo.id);
      setTimeout(() => setCopiedCloneId(null), 1500);
    } catch {
      // ignore
    }
  };

  // #25 Editable Colored Filter Chips
  const activeChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];
    if (appliedFilters.alternativeTo) {
      chips.push({
        key: 'alt',
        label: `Alt: ${appliedFilters.alternativeTo}`,
        onRemove: () => applyNewFilters({ ...appliedFilters, alternativeTo: '', keyword: '' }),
      });
    }
    if (appliedFilters.trendingWindow !== 'none') {
      chips.push({
        key: 'trend',
        label: `Trending: ${appliedFilters.trendingWindow}`,
        onRemove: () => applyNewFilters({ ...appliedFilters, trendingWindow: 'none', createdWithin: 'any' }),
      });
    }
    if (appliedFilters.language) {
      chips.push({
        key: 'lang',
        label: `${t('filterLanguageLabel')}: ${appliedFilters.language}`,
        onRemove: () => applyNewFilters({ ...appliedFilters, language: '' }),
      });
    }
    if (appliedFilters.platform !== 'any') {
      chips.push({
        key: 'plat',
        label: `${t('filterPlatformLabel')}: ${appliedFilters.platform}`,
        onRemove: () => applyNewFilters({ ...appliedFilters, platform: 'any' }),
      });
    }
    if (appliedFilters.topic) {
      chips.push({
        key: 'topic',
        label: `#${appliedFilters.topic}`,
        onRemove: () => applyNewFilters({ ...appliedFilters, topic: '' }),
      });
    }
    if (appliedFilters.license !== 'any') {
      chips.push({
        key: 'lic',
        label: appliedFilters.license.toUpperCase(),
        onRemove: () => applyNewFilters({ ...appliedFilters, license: 'any' }),
      });
    }
    if (appliedFilters.hasHomepageOnly) {
      chips.push({
        key: 'demo',
        label: t('liveDemoBtn'),
        onRemove: () => applyNewFilters({ ...appliedFilters, hasHomepageOnly: false }),
      });
    }
    if (appliedFilters.excludeKeywords.trim()) {
      chips.push({
        key: 'ex',
        label: `-${appliedFilters.excludeKeywords.trim()}`,
        onRemove: () => applyNewFilters({ ...appliedFilters, excludeKeywords: '' }),
      });
    }
    if (appliedFilters.ownerFilter.trim()) {
      chips.push({
        key: 'owner',
        label: `@${appliedFilters.ownerFilter.trim()}`,
        onRemove: () => applyNewFilters({ ...appliedFilters, ownerFilter: '' }),
      });
    }
    return chips;
  }, [appliedFilters, t]);

  const rescueLabel = (id: 'widenDate' | 'lowerStars' | 'clearLanguage' | 'clearPlatform' | 'clearExcludes') => {
    const map = {
      widenDate: 'rescueWidenDate',
      lowerStars: 'rescueLowerStars',
      clearLanguage: 'rescueClearLanguage',
      clearPlatform: 'rescueClearPlatform',
      clearExcludes: 'rescueClearExcludes',
    } as const;
    return t(map[id]);
  };

  const githubSearchUrl = `https://github.com/search?q=${encodeURIComponent(generatedQuery)}&type=repositories`;

  return (
    <div className="space-y-5">
      {/* #01 Trending / #02 Category Shelves / #03 For You / #06 Alternatives */}
      <DiscoverShelvesBar
        currentLanguage={appliedFilters.language}
        activeTrending={appliedFilters.trendingWindow}
        onApplyFilters={(next) => applyNewFilters(next)}
      />

      {/* AI Natural-Language Search Hero (#21, #24, #25) */}
      <section
        className="surface-card rounded-2xl p-5 sm:p-6 border"
        style={{
          borderColor: 'color-mix(in srgb, var(--accent-purple) 40%, var(--border-default))',
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <Bot className="w-5 h-5" style={{ color: 'var(--accent-purple)' }} />
              <h2 className="text-base sm:text-lg font-bold">{t('aiSearchTitle')}</h2>
              <span
                className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                style={{
                  backgroundColor: hasAiKey ? 'var(--accent-purple-bg)' : 'var(--accent-green-bg)',
                  color: hasAiKey ? 'var(--accent-purple)' : 'var(--accent-green)',
                }}
              >
                {hasAiKey ? t('aiSearchEngineLlm') : t('aiSearchEngineLocal')}
              </span>
            </div>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              {t('aiSearchSubtitle')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenTokenModal('ai')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-secondary)',
            }}
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>{t('aiSearchConfigureBtn')}</span>
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAiSearch();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder={t('aiSearchPlaceholder')}
            className="flex-1 px-4 py-2.5 rounded-xl border text-sm outline-none focus:ring-2"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            type="submit"
            disabled={aiThinking || !aiPrompt.trim()}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
            style={{ backgroundColor: 'var(--accent-purple)' }}
          >
            {aiThinking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{aiThinking ? t('aiSearchThinking') : t('aiSearchSubmit')}</span>
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          {[t('aiSearchExample1'), t('aiSearchExample2'), t('aiSearchExample3')].map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => void handleAiSearch(ex)}
              className="px-2.5 py-1 rounded-full border text-left cursor-pointer transition-colors hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-muted)',
                color: 'var(--text-secondary)',
              }}
            >
              “{ex}”
            </button>
          ))}
        </div>

        {/* AI Plan Feedback + #24 Incremental Follow-Up Tweak Bar */}
        {aiPlan && (
          <div
            className="mt-3.5 p-3 rounded-xl border text-xs space-y-2.5"
            style={{
              backgroundColor: 'var(--accent-purple-bg)',
              borderColor: 'color-mix(in srgb, var(--accent-purple) 35%, transparent)',
            }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold" style={{ color: 'var(--accent-purple)' }}>
                {t('aiSearchUnderstood')}
              </span>
              <span style={{ color: 'var(--text-primary)' }}>{aiPlan.explanation}</span>
            </div>
            {aiPlan.fallbackNotice && (
              <p style={{ color: 'var(--accent-amber)' }}>
                {t('aiSearchFallbackNote', { reason: aiPlan.fallbackNotice })}
              </p>
            )}

            <form onSubmit={(e) => void handleFollowUp(e)} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={followUpInput}
                onChange={(e) => setFollowUpInput(e.target.value)}
                placeholder={t('aiFollowUpPlaceholder')}
                className="flex-1 px-3 py-1.5 rounded-lg border text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="submit"
                disabled={followUpLoading || !followUpInput.trim()}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-50 shrink-0"
                style={{ backgroundColor: 'var(--accent-purple)' }}
              >
                {followUpLoading ? '...' : t('aiFollowUpBtn')}
              </button>
            </form>
          </div>
        )}
      </section>

      {/* Main Visual Filter Panel + Collapsible More Filters Drawer (#09, #12, #13, #14) */}
      <section className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight mb-1">
              {t('discoverTitle')}
            </h1>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              {t('discoverSubtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLibraryOpen(true)}
              className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-primary)',
              }}
            >
              <Bookmark className="w-3.5 h-3.5" style={{ color: 'var(--accent-amber)' }} />
              <span>{t('libraryBtn')}</span>
              {(savedSearches.length + collections.length > 0) && (
                <span className="mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  ({savedSearches.length + collections.length})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleShareFilterUrl()}
              className="px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-primary)',
              }}
            >
              {copiedUrl ? (
                <Check className="w-3.5 h-3.5" style={{ color: 'var(--accent-green)' }} />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span>{copiedUrl ? t('shareFilterUrlCopied') : t('shareFilterUrlBtn')}</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleApply} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('filterKeywordLabel')}
              </label>
              <input
                type="text"
                value={filters.keyword}
                onChange={(e) => setFilters((f) => ({ ...f, keyword: e.target.value, alternativeTo: '' }))}
                placeholder={t('filterKeywordPlaceholder')}
                className="w-full px-3 py-2 rounded-lg border text-sm outline-none focus:ring-2"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('filterLanguageLabel')}
              </label>
              <select
                value={filters.language}
                onChange={(e) => setFilters((f) => ({ ...f, language: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="">{t('filterLanguageAll')}</option>
                {POPULAR_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('filterUpdatedLabel')}
              </label>
              <select
                value={filters.updatedWithin}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    updatedWithin: e.target.value as UpdatedWithinPreset,
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="any">{t('filterUpdatedAny')}</option>
                <option value="30d">{t('filterUpdated30d')}</option>
                <option value="90d">{t('filterUpdated90d')}</option>
                <option value="180d">{t('filterUpdated180d')}</option>
                <option value="365d">{t('filterUpdated365d')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('filterStarsLabel')}
              </label>
              <select
                value={filters.stars}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, stars: e.target.value as StarsPreset, minStars: '', maxStars: '' }))
                }
                className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="any">{t('filterStarsAny')}</option>
                <option value="rising">{t('filterStarsRising')}</option>
                <option value="100+">100+ ★</option>
                <option value="500+">500+ ★</option>
                <option value="1000+">1,000+ ★</option>
                <option value="5000+">5,000+ ★</option>
                <option value="10000+">10,000+ ★</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('filterLicenseLabel')}
              </label>
              <select
                value={filters.license}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, license: e.target.value as LicensePreset }))
                }
                className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="any">{t('filterLicenseAny')}</option>
                <option value="mit">MIT</option>
                <option value="apache-2.0">Apache-2.0</option>
                <option value="gpl-3.0">GPL-3.0</option>
                <option value="bsd-3-clause">BSD-3-Clause</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('filterSortLabel')}
              </label>
              <select
                value={filters.sort}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, sort: e.target.value as SortOption }))
                }
                className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="stars">{t('filterSortStars')}</option>
                <option value="updated">{t('filterSortUpdated')}</option>
                <option value="forks">{t('filterSortForks')}</option>
                <option value="best-match">{t('filterSortBest')}</option>
              </select>
            </div>
          </div>

          {/* Progressive "More Filters" Drawer */}
          <DiscoverMoreFilters
            open={moreFiltersOpen}
            onToggleOpen={() => setMoreFiltersOpen((prev) => !prev)}
            filters={filters}
            onChange={setFilters}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm cursor-pointer select-none">
              <input
                type="checkbox"
                checked={filters.excludeArchived}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, excludeArchived: e.target.checked }))
                }
                className="w-4 h-4 rounded"
              />
              <span>{t('filterExcludeArchived')}</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-secondary)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('discoverResetBtn')}</span>
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent-blue)' }}
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>{t('discoverSearchBtn')}</span>
              </button>
            </div>
          </div>
        </form>

        {/* #25 Editable Colored Active Filter Chips */}
        {activeChips.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {activeChips.map((chip) => (
              <span
                key={chip.key}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border"
                style={{
                  backgroundColor: 'var(--accent-blue-bg)',
                  borderColor: 'color-mix(in srgb, var(--accent-blue) 35%, transparent)',
                  color: 'var(--accent-blue)',
                }}
              >
                <span>{chip.label}</span>
                <button
                  type="button"
                  onClick={chip.onRemove}
                  className="cursor-pointer hover:opacity-75"
                  aria-label="Remove filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Transparent Generated GitHub Query Bar */}
        <div
          className="mt-4 pt-3.5 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--border-muted)' }}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="shrink-0" style={{ color: 'var(--text-muted)' }}>
              {t('discoverGeneratedQuery')}
            </span>
            <code
              className="mono px-2 py-1 rounded truncate"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {generatedQuery}
            </code>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyQuery()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border cursor-pointer"
              style={{
                borderColor: 'var(--border-default)',
                color: 'var(--text-secondary)',
              }}
            >
              {copiedQuery ? <Check className="w-3 h-3" style={{ color: 'var(--accent-green)' }} /> : <Copy className="w-3 h-3" />}
              <span>{t('discoverCopyQuery')}</span>
            </button>
            <a
              href={githubSearchUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:underline"
              style={{ color: 'var(--accent-blue)' }}
            >
              <span>{t('discoverOpenOnGitHub')}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </section>

      {/* Error */}
      {error && (
        <div
          className="rounded-2xl p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--accent-red-bg)',
            borderColor: 'color-mix(in srgb, var(--accent-red) 40%, transparent)',
            color: 'var(--accent-red)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <XCircle className="w-5 h-5 shrink-0" />
            <p className="text-sm font-medium">{error.message}</p>
          </div>
          {error.isRateLimit && (
            <button
              type="button"
              onClick={() => onOpenTokenModal('github')}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--accent-blue)' }}
            >
              {t('errorRateLimitCta')}
            </button>
          )}
        </div>
      )}

      {/* Results Toolbar: Count, View Switcher (#16), AI Top-10 Summary (#23), Translate All (#30) */}
      {!error && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs sm:text-sm">
          <span style={{ color: 'var(--text-secondary)' }}>
            {loading
              ? t('loadingDiscover')
              : t('discoverResultsCount', { count: formatCompactNumber(totalCount, locale) })}
          </span>

          {!loading && visibleItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {/* #23 AI Top-10 Summary Button */}
              <button
                type="button"
                disabled={aiSummarizing}
                onClick={() => void handleSummarizeTop()}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--accent-purple-bg)',
                  borderColor: 'color-mix(in srgb, var(--accent-purple) 40%, transparent)',
                  color: 'var(--accent-purple)',
                }}
              >
                {aiSummarizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{aiSummarizing ? t('aiSummarizing') : t('aiSummarizeTopBtn')}</span>
              </button>

              {/* #30 Batch Translate Button */}
              {locale !== 'en' && (
                <button
                  type="button"
                  disabled={translating}
                  onClick={() => void handleTranslateAll()}
                  className="px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {translating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Languages className="w-3.5 h-3.5" />}
                  <span>{translating ? t('translatingBtn') : t('translateAllBtn')}</span>
                </button>
              )}

              {/* #16 Card / Compact Table Switch */}
              <div className="inline-flex items-center gap-1 p-1 rounded-xl surface-subtle">
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    backgroundColor: viewMode === 'cards' ? 'var(--bg-surface)' : 'transparent',
                    color: viewMode === 'cards' ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>{t('viewCards')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    backgroundColor: viewMode === 'table' ? 'var(--bg-surface)' : 'transparent',
                    color: viewMode === 'table' ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span>{t('viewTable')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* #23 AI Top-10 Summary Output Panel */}
      {aiSummaryError && (
        <div className="rounded-xl p-3.5 border text-xs" style={{ backgroundColor: 'var(--accent-red-bg)', color: 'var(--accent-red)', borderColor: 'transparent' }}>
          {aiSummaryError}
        </div>
      )}
      {aiSummary && (
        <section
          className="surface-card rounded-2xl p-5 border space-y-3"
          style={{
            borderColor: 'color-mix(in srgb, var(--accent-purple) 45%, var(--border-default))',
            backgroundColor: 'color-mix(in srgb, var(--accent-purple-bg) 40%, var(--bg-surface))',
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-bold">{aiSummary.headline}</p>
              <div className="mt-1.5 text-xs flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-full font-semibold text-white" style={{ backgroundColor: 'var(--accent-purple)' }}>
                  👑 {t('aiSummaryTopPick')}: {aiSummary.topPickFullName}
                </span>
                <span style={{ color: 'var(--text-secondary)' }}>{aiSummary.topPickReason}</span>
              </div>
            </div>
            <button type="button" onClick={() => setAiSummary(null)} className="p-1 cursor-pointer" style={{ color: 'var(--text-muted)' }}>
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-2.5">
            {aiSummary.items.map((it) => (
              <button
                key={it.fullName}
                type="button"
                onClick={() => onInspectRepo(it.fullName)}
                className="text-left p-2.5 rounded-xl border text-xs cursor-pointer hover:opacity-90"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-muted)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="mono font-semibold" style={{ color: 'var(--accent-blue)' }}>{it.fullName}</span>
                  <span className="text-[11px] px-1.5 py-0.5 rounded" style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}>
                    {it.bestFor}
                  </span>
                </div>
                <p className="mt-1" style={{ color: 'var(--text-secondary)' }}>{it.summary}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Loading Spinner */}
      {loading && (
        <div className="surface-card rounded-2xl p-10 flex items-center justify-center gap-3">
          <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--accent-blue)' }} />
          <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t('loadingDiscover')}
          </span>
        </div>
      )}

      {/* #22 Low / Zero Result Smart Rescue Bar */}
      {!loading && !error && rescueSuggestions.length > 0 && (
        <div
          className="surface-card rounded-2xl p-4 sm:p-5 border space-y-2.5"
          style={{ borderColor: 'color-mix(in srgb, var(--accent-amber) 45%, var(--border-default))' }}
        >
          <p className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--accent-amber)' }}>
            {t('rescueTitle')}
          </p>
          <div className="flex flex-wrap gap-2">
            {rescueSuggestions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => applyNewFilters({ ...appliedFilters, ...s.patch })}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-amber-bg)',
                  borderColor: 'color-mix(in srgb, var(--accent-amber) 40%, transparent)',
                  color: 'var(--accent-amber)',
                }}
              >
                {rescueLabel(s.id)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && visibleItems.length === 0 && (
        <div className="surface-card rounded-2xl p-10 text-center">
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t('discoverNoResults')}
          </p>
        </div>
      )}

      {/* Results View: Table (#16) or Cards */}
      {!loading && !error && visibleItems.length > 0 && (
        <>
          {viewMode === 'table' ? (
            <DiscoverResultsTable
              items={visibleItems}
              selectedForPk={selectedForPk}
              seenSet={seenSet}
              translations={translations}
              onTogglePk={handleTogglePk}
              onInspectRepo={(fullName) => {
                const match = visibleItems.find((r) => r.full_name === fullName);
                if (match) recordTasteSignal(match);
                onInspectRepo(fullName);
              }}
              onDismissRepo={(fullName) => setDismissed(dismissRepo(fullName))}
            />
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,350px),1fr))] gap-4">
              {visibleItems.map((repo) => {
                const pkChecked = selectedForPk.includes(repo.full_name);
                const seen = seenSet.has(repo.full_name.toLowerCase());
                const translated = translations[repo.full_name];
                const gTransUrl = repo.description
                  ? `https://translate.google.com/?sl=auto&tl=${encodeURIComponent(locale)}&text=${encodeURIComponent(repo.description)}&op=translate`
                  : null;

                return (
                  <article
                    key={repo.id}
                    className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-3.5 transition-shadow hover:shadow-md relative min-w-0"
                    style={{ opacity: seen ? 0.92 : 1 }}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {/* #17 PK checkbox */}
                          <input
                            type="checkbox"
                            checked={pkChecked}
                            disabled={!pkChecked && selectedForPk.length >= 3}
                            onChange={() => handleTogglePk(repo.full_name)}
                            title={t('compareCheckboxLabel')}
                            className="w-4 h-4 rounded shrink-0 cursor-pointer"
                          />
                          <img
                            src={repo.owner.avatar_url}
                            alt=""
                            className="w-6 h-6 rounded-md border shrink-0"
                            style={{ borderColor: 'var(--border-muted)' }}
                            loading="lazy"
                          />
                          <a
                            href={repo.html_url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-sm sm:text-base mono hover:underline truncate"
                            style={{ color: 'var(--accent-blue)' }}
                          >
                            {repo.full_name}
                          </a>
                          {seen && (
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] shrink-0"
                              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
                            >
                              {t('seenBadge')}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {repo.language && (
                            <span
                              className="px-2 py-0.5 rounded-full text-[11px] font-medium"
                              style={{
                                backgroundColor: 'var(--bg-subtle)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              {repo.language}
                            </span>
                          )}
                          {/* #27 Save to Collection button */}
                          <button
                            type="button"
                            title={t('saveToCollectionTitle')}
                            onClick={() =>
                              setColPickerRepoId((prev) => (prev === repo.id ? null : repo.id))
                            }
                            className="p-1 rounded-md cursor-pointer hover:opacity-80"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <FolderPlus className="w-3.5 h-3.5" />
                          </button>
                          {/* #15 Dismiss button */}
                          <button
                            type="button"
                            title={t('dismissRepoTitle')}
                            onClick={() => setDismissed(dismissRepo(repo.full_name))}
                            className="p-1 rounded-md cursor-pointer hover:opacity-80"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Inline Collection Picker Popover (#27) */}
                      {colPickerRepoId === repo.id && (
                        <div
                          className="mb-2.5 p-2.5 rounded-xl border text-xs space-y-1.5"
                          style={{
                            backgroundColor: 'var(--bg-subtle)',
                            borderColor: 'var(--border-default)',
                          }}
                        >
                          {collections.length === 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                setColPickerRepoId(null);
                                setLibraryOpen(true);
                              }}
                              className="underline cursor-pointer"
                              style={{ color: 'var(--accent-blue)' }}
                            >
                              + {t('collectionCreateBtn')}
                            </button>
                          ) : (
                            collections.map((col) => {
                              const inCol = col.repos.some(
                                (r) => r.fullName.toLowerCase() === repo.full_name.toLowerCase(),
                              );
                              return (
                                <label key={col.id} className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={inCol}
                                    onChange={() =>
                                      setCollections(toggleRepoInCollection(col.id, repo))
                                    }
                                    className="w-3.5 h-3.5"
                                  />
                                  <span>📁 {col.name}</span>
                                </label>
                              );
                            })
                          )}
                        </div>
                      )}

                      {/* Description + #30 Translation */}
                      <p
                        className="text-xs sm:text-sm line-clamp-2 leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {translated || repo.description || '—'}
                      </p>

                      {/* #19 Clickable Topic Pills */}
                      {repo.topics && repo.topics.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {repo.topics.slice(0, 4).map((topic) => (
                            <button
                              key={topic}
                              type="button"
                              onClick={() =>
                                applyNewFilters({
                                  ...DEFAULT_DISCOVER_FILTERS,
                                  topic,
                                  updatedWithin: '180d',
                                  stars: '100+',
                                })
                              }
                              className="px-2 py-0.5 rounded-full text-[11px] mono cursor-pointer hover:underline"
                              style={{
                                backgroundColor: 'var(--bg-subtle)',
                                color: 'var(--accent-blue)',
                              }}
                            >
                              #{topic}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Stats + Quick Actions */}
                    <div
                      className="space-y-2.5 pt-3 border-t"
                      style={{ borderColor: 'var(--border-muted)' }}
                    >
                      <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--text-primary)' }}>
                          <Star className="w-3.5 h-3.5" style={{ color: 'var(--accent-amber)' }} />
                          {formatCompactNumber(repo.stargazers_count, locale)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <GitFork className="w-3.5 h-3.5" />
                          {formatCompactNumber(repo.forks_count, locale)}
                        </span>
                        {repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION' && (
                          <span className="inline-flex items-center gap-1">
                            <Scale className="w-3.5 h-3.5" />
                            {repo.license.spdx_id}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {formatRelativeDate(repo.pushed_at, locale)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          {/* #12 Live Demo Button */}
                          {repo.homepage && (
                            <a
                              href={repo.homepage.startsWith('http') ? repo.homepage : `https://${repo.homepage}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 font-medium hover:opacity-85"
                              style={{
                                backgroundColor: 'var(--accent-blue-bg)',
                                borderColor: 'color-mix(in srgb, var(--accent-blue) 35%, transparent)',
                                color: 'var(--accent-blue)',
                              }}
                            >
                              <Globe className="w-3 h-3" />
                              <span>{t('liveDemoBtn')}</span>
                            </a>
                          )}

                          {/* #07 Find Similar Button */}
                          <button
                            type="button"
                            onClick={() => {
                              recordTasteSignal(repo);
                              applyNewFilters(buildSimilarRepoFilters(repo));
                            }}
                            className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer"
                            style={{
                              backgroundColor: 'var(--bg-subtle)',
                              borderColor: 'var(--border-default)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            <Compass className="w-3 h-3" />
                            <span>{t('findSimilarBtn')}</span>
                          </button>

                          {/* #19 Copy git clone */}
                          <button
                            type="button"
                            onClick={() => void handleCopyClone(repo)}
                            className="px-2 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer"
                            style={{
                              backgroundColor: 'var(--bg-subtle)',
                              borderColor: 'var(--border-default)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            {copiedCloneId === repo.id ? (
                              <Check className="w-3 h-3" style={{ color: 'var(--accent-green)' }} />
                            ) : (
                              <Terminal className="w-3 h-3" />
                            )}
                            <span>{copiedCloneId === repo.id ? t('cloneCopied') : t('copyCloneBtn')}</span>
                          </button>

                          {/* #30 Zero-key quick translate link */}
                          {locale !== 'en' && !translated && gTransUrl && (
                            <a
                              href={gTransUrl}
                              target="_blank"
                              rel="noreferrer"
                              title={t('translateSingleBtn')}
                              className="px-2 py-1 rounded-lg border inline-flex items-center gap-1"
                              style={{
                                backgroundColor: 'var(--bg-subtle)',
                                borderColor: 'var(--border-default)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              <Languages className="w-3 h-3" />
                            </a>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            recordTasteSignal(repo);
                            onInspectRepo(repo.full_name);
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer text-white"
                          style={{ backgroundColor: 'var(--accent-green)' }}
                        >
                          <Activity className="w-3.5 h-3.5" />
                          <span>{t('discoverInspectAction')}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalCount > 24 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-4 py-2 rounded-xl border text-xs font-medium cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                }}
              >
                {t('discoverPrevPage')}
              </button>
              <span className="text-xs mono" style={{ color: 'var(--text-secondary)' }}>
                {t('discoverPageLabel', { page })}
              </span>
              <button
                type="button"
                disabled={page * 24 >= Math.min(totalCount, 1000)}
                onClick={() => setPage((p) => p + 1)}
                className="px-4 py-2 rounded-xl border text-xs font-medium cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                }}
              >
                {t('discoverNextPage')}
              </button>
            </div>
          )}
        </>
      )}

      {/* #17 Floating Side-by-Side PK Compare Bar */}
      {selectedForPk.length > 0 && (
        <div
          className="sticky bottom-4 z-20 mx-auto max-w-2xl rounded-2xl px-4 py-3 border shadow-lg flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--accent-blue)',
          }}
        >
          <div className="text-xs font-semibold flex flex-wrap items-center gap-2">
            <span>{t('compareBarSummary', { count: selectedForPk.length })}</span>
            <span className="mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {selectedForPk.join(' vs ')}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedForPk([])}
              className="px-2.5 py-1.5 rounded-lg text-xs cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              {t('compareClearBtn')}
            </button>
            <button
              type="button"
              disabled={selectedForPk.length < 2}
              onClick={() => setPkOpen(true)}
              className="px-4 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-40"
              style={{ backgroundColor: 'var(--accent-blue)' }}
            >
              {t('compareStartBtn')}
            </button>
          </div>
        </div>
      )}

      <ComparePkModal
        open={pkOpen}
        repoNames={selectedForPk}
        onClose={() => setPkOpen(false)}
        onInspectRepo={onInspectRepo}
      />

      <CollectionsModal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        currentFilters={appliedFilters}
        savedSearches={savedSearches}
        collections={collections}
        dismissed={dismissed}
        onSavedSearchesChange={setSavedSearches}
        onCollectionsChange={setCollections}
        onDismissedChange={setDismissed}
        onApplySavedSearch={(saved) => applyNewFilters(saved)}
        onInspectRepo={onInspectRepo}
      />
    </div>
  );
}
