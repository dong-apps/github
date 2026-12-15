import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  GitCommitHorizontal,
  GitFork,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  Star,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type { DiscoverFilters, HealthSignal, HistoryEntry, InspectionResult, WatchlistEntry } from '../types/github';
import { GitHubApiError, inspectRepository, parseRepoInput } from '../lib/githubApi';
import { isBotCommit } from '../lib/healthEngine';
import { buildSimilarRepoFilters } from '../lib/discoverCatalog';
import { recordTasteSignal } from '../lib/discoverStorage';
import { formatCompactNumber, formatRelativeDate } from '../lib/formatters';
import {
  acknowledgeWatchUpdate,
  clearHistory,
  getHistory,
  getWatchlist,
  isWatched,
  recordHistory,
  removeWatchRepo,
  toggleWatchRepo,
} from '../lib/userLists';
import { DownloadCard } from './DownloadCard';
import { ForkRadarCard } from './ForkRadarCard';
import { BookmarkletBar } from './BookmarkletBar';
import { HistoryWatchlistPanel } from './HistoryWatchlistPanel';
import { TopIssuesCard } from './TopIssuesCard';
import { FileExplorerCard } from './FileExplorerCard';
import { ShareCardModal } from './ShareCardModal';
import { ReplacementRadarCard } from './ReplacementRadarCard';

const EXAMPLE_REPOS = [
  'cli/cli',
  'yt-dlp/yt-dlp',
  'jesseduffield/lazygit',
  'facebook/create-react-app',
];

interface InspectViewProps {
  selectedRepo: string | null;
  onSelectRepo: (fullName: string) => void;
  onFindSimilar?: (filters: DiscoverFilters) => void;
  onOpenTokenModal: () => void;
}

export function InspectView({
  selectedRepo,
  onSelectRepo,
  onFindSimilar,
  onOpenTokenModal,
}: InspectViewProps) {
  const { t, locale } = useI18n();
  const [input, setInput] = useState(selectedRepo ?? '');
  const [inputError, setInputError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<InspectionResult | null>(null);
  const [apiError, setApiError] = useState<{
    message: string;
    isRateLimit: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>(() => getHistory());
  const [watchlist, setWatchlist] = useState<WatchlistEntry[]>(() => getWatchlist());

  const runInspect = useCallback(
    async (fullName: string, forceRefresh = false) => {
      const parsed = parseRepoInput(fullName);
      if (!parsed) {
        setInputError(t('inspectInvalidUrl'));
        return;
      }
      setInputError(null);
      setApiError(null);
      setLoading(true);
      try {
        const data = await inspectRepository(parsed.owner, parsed.repo, forceRefresh);
        setResult(data);
        setInput(data.repo.full_name);
        setHistory(recordHistory(data));
        recordTasteSignal(data.repo);
        setWatchlist(acknowledgeWatchUpdate(data.repo.full_name, data.latestRelease?.tag_name ?? null));
      } catch (err) {
        setResult(null);
        if (err instanceof GitHubApiError) {
          if (err.isRateLimit) {
            setApiError({ message: t('errorRateLimit'), isRateLimit: true });
          } else if (err.status === 404) {
            setApiError({ message: t('errorNotFound'), isRateLimit: false });
          } else {
            setApiError({ message: err.message || t('errorGeneric'), isRateLimit: false });
          }
        } else {
          setApiError({ message: t('errorGeneric'), isRateLimit: false });
        }
      } finally {
        setLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    if (selectedRepo) {
      setInput(selectedRepo);
      void runInspect(selectedRepo, false);
    }
  }, [selectedRepo, runInspect]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseRepoInput(input);
    if (!parsed) {
      setInputError(t('inspectInvalidUrl'));
      return;
    }
    const normalized = `${parsed.owner}/${parsed.repo}`;
    if (normalized.toLowerCase() === selectedRepo?.toLowerCase()) {
      void runInspect(normalized, false);
    } else {
      onSelectRepo(normalized);
    }
  };

  const handleCopyShareLink = async () => {
    if (!result) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('tab');
    url.searchParams.set('repo', result.repo.full_name);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const renderSignalText = (signal: HealthSignal): { label: string; detail: string } => {
    switch (signal.id) {
      case 'archived':
        return {
          label: t('signalArchivedLabel'),
          detail: t('signalArchivedDetail'),
        };
      case 'activity':
        return {
          label: t('signalActivityLabel'),
          detail: t('signalActivityDetail', { days: Number(signal.meta?.days ?? 0) }),
        };
      case 'releases':
        return {
          label: t('signalReleasesLabel'),
          detail:
            signal.meta?.hasRelease === false
              ? t('signalReleasesNone')
              : t('signalReleasesDetail', {
                  tag: String(signal.meta?.tag ?? ''),
                  days: Number(signal.meta?.days ?? 0),
                }),
        };
      case 'license':
        return {
          label: t('signalLicenseLabel'),
          detail:
            signal.meta?.name === 'NONE'
              ? t('signalLicenseNone')
              : t('signalLicenseDetail', { name: String(signal.meta?.name ?? '') }),
        };
      case 'community':
        return {
          label: t('signalCommunityLabel'),
          detail: t('signalCommunityDetail', {
            stars: formatCompactNumber(Number(signal.meta?.stars ?? 0), locale),
            forks: formatCompactNumber(Number(signal.meta?.forks ?? 0), locale),
          }),
        };
      case 'commits':
        return {
          label: t('signalCommitsLabel'),
          detail:
            Number(signal.meta?.total ?? 0) === 0
              ? t('signalCommitsNone')
              : t('signalCommitsDetail', {
                  human: Number(signal.meta?.human ?? 0),
                  total: Number(signal.meta?.total ?? 0),
                }),
        };
    }
  };

  const getVerdictStyle = (verdict: InspectionResult['health']['verdict']) => {
    if (verdict === 'healthy') {
      return {
        bg: 'var(--accent-green-bg)',
        fg: 'var(--accent-green)',
        icon: <CheckCircle2 className="w-6 h-6 shrink-0" />,
        title: t('verdictHealthyTitle'),
      };
    }
    if (verdict === 'caution') {
      return {
        bg: 'var(--accent-amber-bg)',
        fg: 'var(--accent-amber)',
        icon: <AlertTriangle className="w-6 h-6 shrink-0" />,
        title: t('verdictCautionTitle'),
      };
    }
    return {
      bg: 'var(--accent-red-bg)',
      fg: 'var(--accent-red)',
      icon: <ShieldAlert className="w-6 h-6 shrink-0" />,
      title: t('verdictRiskTitle'),
    };
  };

  const getVerdictReason = (health: InspectionResult['health']): string => {
    switch (health.verdictReason) {
      case 'archived':
        return t('verdictReasonArchived');
      case 'archived_with_fork':
        return t('verdictReasonArchivedWithFork', { count: health.fresherForksCount });
      case 'stale':
        return t('verdictReasonStale');
      case 'stale_with_fork':
        return t('verdictReasonStaleWithFork', { count: health.fresherForksCount });
      case 'slowing':
        return t('verdictReasonSlowing');
      default:
        return t('verdictReasonHealthy');
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero & Search Bar */}
      <section className="surface-card rounded-2xl p-6 sm:p-8">
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2.5">
            {t('inspectTitle')}
          </h1>
          <p className="text-sm sm:text-base mb-6" style={{ color: 'var(--text-secondary)' }}>
            {t('inspectSubtitle')}
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                className="w-4.5 h-4.5 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (inputError) setInputError(null);
                }}
                placeholder={t('inspectPlaceholder')}
                className="w-full pl-10 pr-4 py-3 rounded-xl border text-sm sm:text-base mono outline-none focus:ring-2"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: inputError ? 'var(--accent-red)' : 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 rounded-xl text-sm sm:text-base font-semibold text-white cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2 shrink-0"
              style={{ backgroundColor: 'var(--accent-blue)' }}
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{t('inspectSubmit')}</span>
            </button>
          </form>

          {inputError && (
            <p className="text-xs mt-2 text-left" style={{ color: 'var(--accent-red)' }}>
              {inputError}
            </p>
          )}

          {/* Quick Examples */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span style={{ color: 'var(--text-muted)' }}>{t('inspectExamplesLabel')}</span>
            {EXAMPLE_REPOS.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => onSelectRepo(ex)}
                className="px-2.5 py-1 rounded-full border mono cursor-pointer transition-colors hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Bookmarklet Bar */}
      <BookmarkletBar />

      {/* Local History & Watchlist Panel */}
      <HistoryWatchlistPanel
        history={history}
        watchlist={watchlist}
        onSelectRepo={onSelectRepo}
        onClearHistory={() => {
          clearHistory();
          setHistory([]);
        }}
        onRemoveWatch={(fullName) => setWatchlist(removeWatchRepo(fullName))}
        onWatchlistUpdated={setWatchlist}
      />

      {/* Loading State */}
      {loading && (
        <div className="surface-card rounded-2xl p-10 flex flex-col items-center justify-center gap-3 text-center">
          <Loader2 className="w-8 h-8 animate-spin" style={{ color: 'var(--accent-blue)' }} />
          <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
            {t('loadingInspect')}
          </p>
        </div>
      )}

      {/* Error State */}
      {!loading && apiError && (
        <div
          className="rounded-2xl p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{
            backgroundColor: 'var(--accent-red-bg)',
            borderColor: 'color-mix(in srgb, var(--accent-red) 40%, transparent)',
            color: 'var(--accent-red)',
          }}
        >
          <div className="flex items-start gap-2.5">
            <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <p className="text-sm font-medium">{apiError.message}</p>
          </div>
          {apiError.isRateLimit && (
            <button
              type="button"
              onClick={onOpenTokenModal}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--accent-blue)' }}
            >
              {t('errorRateLimitCta')}
            </button>
          )}
        </div>
      )}

      {/* Result Dashboard */}
      {!loading && result && (
        <div className="space-y-5">
          {/* Top Verdict + Repo Overview Card */}
          {(() => {
            const vStyle = getVerdictStyle(result.health.verdict);
            return (
              <section className="surface-card rounded-2xl overflow-hidden">
                {/* Verdict Banner */}
                <div
                  className="px-5 sm:px-6 py-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  style={{
                    backgroundColor: vStyle.bg,
                    borderColor: 'var(--border-muted)',
                    color: vStyle.fg,
                  }}
                >
                  <div className="flex items-start gap-3">
                    {vStyle.icon}
                    <div>
                      <h2 className="text-base sm:text-lg font-bold leading-snug">
                        {vStyle.title}
                      </h2>
                      <p className="text-xs sm:text-sm opacity-90 mt-0.5">
                        {getVerdictReason(result.health)}
                      </p>
                    </div>
                  </div>

                  {/* Health Score Pill */}
                  <div
                    className="px-4 py-2 rounded-xl border flex items-center gap-3 shrink-0 self-start sm:self-center"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'color-mix(in srgb, currentColor 30%, var(--border-default))',
                    }}
                  >
                    <div className="text-right">
                      <div className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                        {t('scoreLabel')}
                      </div>
                      <div className="text-2xl font-extrabold mono leading-none">
                        {result.health.score}
                        <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
                          /100
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Repo Metadata & Action Toolbar */}
                <div className="p-5 sm:p-6">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <img
                        src={result.repo.owner.avatar_url}
                        alt={result.repo.owner.login}
                        className="w-12 h-12 rounded-xl border shrink-0"
                        style={{ borderColor: 'var(--border-default)' }}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg sm:text-xl font-bold mono break-all">
                            {result.repo.full_name}
                          </h3>
                          {result.repo.archived && (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold"
                              style={{
                                backgroundColor: 'var(--accent-red-bg)',
                                color: 'var(--accent-red)',
                              }}
                            >
                              <Archive className="w-3 h-3" />
                              Archived
                            </span>
                          )}
                          {result.repo.language && (
                            <span
                              className="px-2 py-0.5 rounded-full text-xs font-medium"
                              style={{
                                backgroundColor: 'var(--bg-subtle)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              {result.repo.language}
                            </span>
                          )}
                        </div>
                        {result.repo.description && (
                          <p className="text-sm mt-1.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                            {result.repo.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {(() => {
                        const watched = isWatched(result.repo.full_name, watchlist);
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              const { list } = toggleWatchRepo(result);
                              setWatchlist(list);
                            }}
                            className="px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                            style={{
                              backgroundColor: watched ? 'var(--accent-amber-bg)' : 'var(--bg-subtle)',
                              borderColor: watched
                                ? 'color-mix(in srgb, var(--accent-amber) 45%, transparent)'
                                : 'var(--border-default)',
                              color: watched ? 'var(--accent-amber)' : 'var(--text-primary)',
                            }}
                          >
                            {watched ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
                            <span>{watched ? t('watchlistWatchingBtn') : t('watchlistAddBtn')}</span>
                          </button>
                        );
                      })()}

                      {onFindSimilar && (
                        <button
                          type="button"
                          onClick={() => onFindSimilar(buildSimilarRepoFilters(result.repo))}
                          className="px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                          style={{
                            backgroundColor: 'var(--bg-subtle)',
                            borderColor: 'var(--border-default)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <Compass className="w-3.5 h-3.5" />
                          <span>{t('findSimilarBtn')}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setShareOpen(true)}
                        className="px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--accent-green-bg)',
                          borderColor: 'color-mix(in srgb, var(--accent-green) 40%, transparent)',
                          color: 'var(--accent-green)',
                        }}
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>{t('shareCardBtn')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyShareLink}
                        className="px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--border-default)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {copied ? <Check className="w-3.5 h-3.5" style={{ color: 'var(--accent-green)' }} /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied ? t('inspectLinkCopied') : t('inspectShareLink')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void runInspect(result.repo.full_name, true)}
                        className="px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--border-default)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{t('inspectRefresh')}</span>
                      </button>

                      <a
                        href={result.repo.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--border-default)',
                          color: 'var(--accent-blue)',
                        }}
                      >
                        <span>{t('inspectOpenGitHub')}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>

                  {/* Key Stats Row */}
                  <div
                    className="mt-5 pt-4 border-t flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm"
                    style={{
                      borderColor: 'var(--border-muted)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--text-primary)' }}>
                      <Star className="w-4 h-4" style={{ color: 'var(--accent-amber)' }} />
                      {formatCompactNumber(result.repo.stargazers_count, locale)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <GitFork className="w-4 h-4" />
                      {formatCompactNumber(result.repo.forks_count, locale)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Scale className="w-4 h-4" />
                      {result.repo.license?.spdx_id && result.repo.license.spdx_id !== 'NOASSERTION'
                        ? result.repo.license.spdx_id
                        : '—'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4" />
                      {formatRelativeDate(result.repo.pushed_at, locale)}
                    </span>
                    {result.fromCache && (
                      <span
                        className="ml-auto text-[11px] px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {t('inspectCachedNotice')}
                      </span>
                    )}
                  </div>
                </div>
              </section>
            );
          })()}

          {/* #08 Active Replacement Radar for Archived / Stale Repos */}
          {(result.repo.archived || result.health.daysSinceLastPush > 365) && (
            <ReplacementRadarCard
              repo={result.repo}
              onInspectRepo={(fullName) => onSelectRepo(fullName)}
            />
          )}

          {/* Smart Direct Download Card */}
          <DownloadCard repo={result.repo} release={result.latestRelease} />

          {/* Selective File Explorer: Subfolder ZIP & Copy for AI */}
          <FileExplorerCard repo={result.repo} />

          {/* Score Breakdown Signals Grid */}
          <section className="surface-card rounded-2xl p-5 sm:p-6">
            <h2 className="text-base sm:text-lg font-semibold mb-4">{t('scoreBreakdownTitle')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {result.health.signals.map((sig) => {
                const { label, detail } = renderSignalText(sig);
                const pct = sig.maxPoints > 0 ? Math.round((sig.points / sig.maxPoints) * 100) : 0;
                const barColor =
                  sig.status === 'good'
                    ? 'var(--accent-green)'
                    : sig.status === 'warn'
                      ? 'var(--accent-amber)'
                      : sig.status === 'bad'
                        ? 'var(--accent-red)'
                        : 'var(--accent-blue)';
                return (
                  <div
                    key={sig.id}
                    className="rounded-xl p-3.5 border flex flex-col justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-muted)',
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold">{label}</span>
                        {sig.maxPoints > 0 && (
                          <span className="text-xs mono font-semibold" style={{ color: barColor }}>
                            +{sig.points}/{sig.maxPoints}
                          </span>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {detail}
                      </p>
                    </div>
                    {sig.maxPoints > 0 && (
                      <div
                        className="h-1.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--bg-subtle)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: barColor }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Top 5 Most-Upvoted Open Issues (On-demand) */}
          <TopIssuesCard repo={result.repo} />

          {/* Active Fork Radar */}
          <ForkRadarCard
            repo={result.repo}
            candidates={result.health.activeForks}
            onInspectFork={(fullName) => onSelectRepo(fullName)}
          />

          {/* Recent Commits Pulse */}
          <section className="surface-card rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <GitCommitHorizontal className="w-5 h-5" style={{ color: 'var(--accent-blue)' }} />
              <h2 className="text-base sm:text-lg font-semibold">{t('commitsTitle')}</h2>
            </div>

            {result.recentCommits.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                {t('commitsEmpty')}
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border-muted)' }}>
                {result.recentCommits.slice(0, 6).map((commit) => {
                  const firstLine = commit.commit.message.split('\n')[0] ?? '';
                  const bot = isBotCommit(commit);
                  const date = commit.commit.author?.date ?? '';
                  return (
                    <a
                      key={commit.sha}
                      href={commit.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="py-2.5 flex items-center justify-between gap-3 hover:opacity-85"
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <span className="mono text-xs px-1.5 py-0.5 rounded shrink-0" style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}>
                          {commit.sha.slice(0, 7)}
                        </span>
                        <span className="text-xs sm:text-sm truncate">{firstLine}</span>
                        {bot && (
                          <span
                            className="px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0"
                            style={{
                              backgroundColor: 'var(--bg-subtle)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            {t('commitsBotBadge')}
                          </span>
                        )}
                      </div>
                      <span className="text-xs shrink-0" style={{ color: 'var(--text-muted)' }}>
                        {date ? formatRelativeDate(date, locale) : ''}
                      </span>
                    </a>
                  );
                })}
              </div>
            )}
          </section>

          <ShareCardModal
            open={shareOpen}
            result={result}
            verdictTitle={getVerdictStyle(result.health.verdict).title}
            onClose={() => setShareOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
