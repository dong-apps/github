import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  Check,
  Clock,
  Copy,
  ExternalLink,
  GitFork,
  Loader2,
  RotateCcw,
  Scale,
  Search,
  Settings2,
  Sparkles,
  Star,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type {
  AiSearchPlan,
  DiscoverFilters,
  GitHubRepo,
  LicensePreset,
  SortOption,
  StarsPreset,
  UpdatedWithinPreset,
} from '../types/github';
import {
  buildGitHubSearchQuery,
  DEFAULT_DISCOVER_FILTERS,
  DISCOVER_PRESETS,
  POPULAR_LANGUAGES,
  type QuickPreset,
} from '../lib/searchQuery';
import { GitHubApiError, searchRepositories } from '../lib/githubApi';
import { hasActiveAiKey, planSearchWithAi } from '../lib/aiSearch';
import { formatCompactNumber, formatRelativeDate } from '../lib/formatters';

interface DiscoverViewProps {
  onInspectRepo: (fullName: string) => void;
  onOpenTokenModal: (tab?: 'github' | 'ai') => void;
  hasAiKey?: boolean;
}

export function DiscoverView({
  onInspectRepo,
  onOpenTokenModal,
  hasAiKey = hasActiveAiKey(),
}: DiscoverViewProps) {
  const { t, locale } = useI18n();
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiThinking, setAiThinking] = useState(false);
  const [aiPlan, setAiPlan] = useState<AiSearchPlan | null>(null);
  const [filters, setFilters] = useState<DiscoverFilters>(DEFAULT_DISCOVER_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<DiscoverFilters>(DEFAULT_DISCOVER_FILTERS);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<GitHubRepo[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [error, setError] = useState<{ message: string; isRateLimit: boolean } | null>(null);
  const [copiedQuery, setCopiedQuery] = useState(false);

  const generatedQuery = useMemo(() => buildGitHubSearchQuery(filters), [filters]);
  const appliedQuery = useMemo(() => buildGitHubSearchQuery(appliedFilters), [appliedFilters]);

  const executeSearch = useCallback(
    async (queryStr: string, sort: SortOption, targetPage: number) => {
      setLoading(true);
      setError(null);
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
    void executeSearch(appliedQuery, appliedFilters.sort, page);
  }, [appliedQuery, appliedFilters.sort, page, executeSearch]);

  const handleApply = (e?: React.FormEvent) => {
    e?.preventDefault();
    setPage(1);
    setAppliedFilters(filters);
  };

  const handlePreset = (preset: QuickPreset) => {
    const next: DiscoverFilters = { ...DEFAULT_DISCOVER_FILTERS, ...preset.filters };
    setFilters(next);
    setPage(1);
    setAppliedFilters(next);
  };

  const handleReset = () => {
    setAiPrompt('');
    setAiPlan(null);
    setFilters(DEFAULT_DISCOVER_FILTERS);
    setPage(1);
    setAppliedFilters(DEFAULT_DISCOVER_FILTERS);
  };

  const handleAiSearch = async (promptOverride?: string) => {
    const raw = (promptOverride ?? aiPrompt).trim();
    if (!raw || aiThinking) return;
    if (promptOverride !== undefined) setAiPrompt(raw);
    setAiThinking(true);
    try {
      const plan = await planSearchWithAi(raw);
      setAiPlan(plan);
      setFilters(plan.filters);
      setPage(1);
      setAppliedFilters(plan.filters);
    } finally {
      setAiThinking(false);
    }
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

  const presetLabel = (id: QuickPreset['id']): string => {
    switch (id) {
      case 'activeTools':
        return t('presetActiveTools');
      case 'risingGems':
        return t('presetRisingGems');
      case 'aiOpenSource':
        return t('presetAiOpenSource');
      case 'desktopApps':
        return t('presetDesktopApps');
    }
  };

  const githubSearchUrl = `https://github.com/search?q=${encodeURIComponent(generatedQuery)}&type=repositories`;

  return (
    <div className="space-y-6">
      {/* AI Natural-Language Search Hero */}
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
            {aiThinking ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{aiThinking ? t('aiSearchThinking') : t('aiSearchSubmit')}</span>
          </button>
        </form>

        {/* Natural-Language Examples */}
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

        {/* AI Plan Feedback */}
        {aiPlan && (
          <div
            className="mt-3.5 p-3 rounded-xl border text-xs space-y-1.5"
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
              <code
                className="mono px-1.5 py-0.5 rounded ml-auto"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-secondary)',
                }}
              >
                {aiPlan.query}
              </code>
            </div>
            {aiPlan.fallbackNotice && (
              <p style={{ color: 'var(--accent-amber)' }}>
                {t('aiSearchFallbackNote', { reason: aiPlan.fallbackNotice })}
              </p>
            )}
          </div>
        )}

        {!hasAiKey && !aiPlan && (
          <p className="mt-2.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {t('aiSearchUpgradeHint')}
          </p>
        )}
      </section>

      {/* Filter Control Panel */}
      <section className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-1.5">
            {t('discoverTitle')}
          </h1>
          <p className="text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
            {t('discoverSubtitle')}
          </p>
        </div>

        {/* One-Click Presets */}
        <div className="flex flex-wrap items-center gap-2 mb-5">
          <span className="text-xs font-medium inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
            <Sparkles className="w-3.5 h-3.5" />
            {t('discoverPresetsLabel')}
          </span>
          {DISCOVER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handlePreset(preset)}
              className="px-3 py-1 rounded-full text-xs font-medium border cursor-pointer transition-colors hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-primary)',
              }}
            >
              {presetLabel(preset.id)}
            </button>
          ))}
        </div>

        {/* Visual Filter Form */}
        <form onSubmit={handleApply} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {/* Keyword */}
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('filterKeywordLabel')}
              </label>
              <input
                type="text"
                value={filters.keyword}
                onChange={(e) => setFilters((f) => ({ ...f, keyword: e.target.value }))}
                placeholder={t('filterKeywordPlaceholder')}
                className="w-full px-3 py-2 rounded-lg border text-sm outline-none focus:ring-2"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            {/* Language */}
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

            {/* Updated Within */}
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

            {/* Stars */}
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('filterStarsLabel')}
              </label>
              <select
                value={filters.stars}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, stars: e.target.value as StarsPreset }))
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

            {/* License */}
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

            {/* Sort */}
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
              onClick={handleCopyQuery}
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

      {/* Results Header */}
      {!error && (
        <div className="flex items-center justify-between text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
          <span>
            {loading
              ? t('loadingDiscover')
              : t('discoverResultsCount', { count: formatCompactNumber(totalCount, locale) })}
          </span>
          {totalCount > 12 && (
            <span className="mono">{t('discoverPageLabel', { page })}</span>
          )}
        </div>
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

      {/* Empty State */}
      {!loading && !error && items.length === 0 && (
        <div className="surface-card rounded-2xl p-10 text-center">
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t('discoverNoResults')}
          </p>
        </div>
      )}

      {/* Repo Cards Grid */}
      {!loading && !error && items.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((repo) => (
              <article
                key={repo.id}
                className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4 transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={repo.owner.avatar_url}
                        alt=""
                        className="w-7 h-7 rounded-lg border shrink-0"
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
                    </div>
                    {repo.language && (
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {repo.language}
                      </span>
                    )}
                  </div>

                  <p
                    className="text-xs sm:text-sm line-clamp-2 leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {repo.description || '—'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t" style={{ borderColor: 'var(--border-muted)' }}>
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

                  <button
                    type="button"
                    onClick={() => onInspectRepo(repo.full_name)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer text-white"
                    style={{ backgroundColor: 'var(--accent-green)' }}
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>{t('discoverInspectAction')}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>

          {/* Pagination */}
          {totalCount > 12 && (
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
                disabled={page * 12 >= Math.min(totalCount, 1000)}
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
    </div>
  );
}
