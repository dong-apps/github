import { useState } from 'react';
import { Bell, Clock, Loader2, RefreshCw, Sparkles, Trash2, X } from 'lucide-react';
import { useI18n } from '../i18n';
import type { HistoryEntry, WatchlistEntry } from '../types/github';
import { fetchLatestReleaseSummary } from '../lib/githubApi';
import { saveWatchlist } from '../lib/userLists';

interface HistoryWatchlistPanelProps {
  history: HistoryEntry[];
  watchlist: WatchlistEntry[];
  onSelectRepo: (fullName: string) => void;
  onClearHistory: () => void;
  onRemoveWatch: (fullName: string) => void;
  onWatchlistUpdated: (next: WatchlistEntry[]) => void;
}

export function HistoryWatchlistPanel({
  history,
  watchlist,
  onSelectRepo,
  onClearHistory,
  onRemoveWatch,
  onWatchlistUpdated,
}: HistoryWatchlistPanelProps) {
  const { t } = useI18n();
  const [checking, setChecking] = useState(false);

  if (history.length === 0 && watchlist.length === 0) {
    return null;
  }

  const handleCheckUpdates = async () => {
    if (watchlist.length === 0 || checking) return;
    setChecking(true);
    try {
      const updated = await Promise.all(
        watchlist.map(async (item): Promise<WatchlistEntry> => {
          try {
            const latest = await fetchLatestReleaseSummary(item.fullName);
            const hasNew =
              Boolean(latest.tag) &&
              Boolean(item.savedTag) &&
              latest.tag !== item.savedTag;
            return {
              ...item,
              latestTag: latest.tag ?? item.latestTag,
              latestReleaseUrl: latest.url ?? item.latestReleaseUrl,
              hasNewRelease: hasNew,
              lastCheckedAt: Date.now(),
            };
          } catch {
            return { ...item, lastCheckedAt: Date.now() };
          }
        }),
      );
      onWatchlistUpdated(saveWatchlist(updated));
    } finally {
      setChecking(false);
    }
  };

  const verdictDotColor = (verdict: HistoryEntry['verdict']) => {
    if (verdict === 'healthy') return 'var(--accent-green)';
    if (verdict === 'caution') return 'var(--accent-amber)';
    return 'var(--accent-red)';
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Watchlist Card */}
      <div className="surface-card rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4" style={{ color: 'var(--accent-amber)' }} />
            <h2 className="text-sm font-semibold">
              {t('watchlistSectionTitle')} ({watchlist.length})
            </h2>
          </div>

          {watchlist.length > 0 && (
            <button
              type="button"
              disabled={checking}
              onClick={() => void handleCheckUpdates()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-primary)',
              }}
            >
              {checking ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3" />
              )}
              <span>{checking ? t('watchlistChecking') : t('watchlistCheckUpdates')}</span>
            </button>
          )}
        </div>

        {watchlist.length === 0 ? (
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {t('watchlistEmpty')}
          </p>
        ) : (
          <div className="space-y-2">
            {watchlist.map((item) => (
              <div
                key={item.fullName}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border"
                style={{
                  backgroundColor: item.hasNewRelease
                    ? 'var(--accent-green-bg)'
                    : 'var(--bg-canvas)',
                  borderColor: item.hasNewRelease
                    ? 'color-mix(in srgb, var(--accent-green) 40%, transparent)'
                    : 'var(--border-muted)',
                }}
              >
                <button
                  type="button"
                  onClick={() => onSelectRepo(item.fullName)}
                  className="min-w-0 flex-1 text-left flex flex-wrap items-center gap-2 cursor-pointer"
                >
                  <span className="text-xs sm:text-sm font-semibold mono truncate hover:underline" style={{ color: 'var(--accent-blue)' }}>
                    {item.fullName}
                  </span>
                  {item.hasNewRelease ? (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold text-white"
                      style={{ backgroundColor: 'var(--accent-green)' }}
                    >
                      <Sparkles className="w-3 h-3" />
                      {t('watchlistNewReleaseBadge', {
                        oldTag: item.savedTag ?? '—',
                        newTag: item.latestTag ?? '',
                      })}
                    </span>
                  ) : (
                    <span className="text-[11px] mono" style={{ color: 'var(--text-secondary)' }}>
                      {item.latestTag ? item.latestTag : t('watchlistNoRelease')}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onRemoveWatch(item.fullName)}
                  aria-label={t('watchlistRemoveLabel')}
                  className="p-1 rounded-md cursor-pointer shrink-0 opacity-70 hover:opacity-100"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent History Card */}
      <div className="surface-card rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4" style={{ color: 'var(--accent-blue)' }} />
            <h2 className="text-sm font-semibold">
              {t('historySectionTitle')} ({history.length})
            </h2>
          </div>

          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1 text-xs cursor-pointer hover:underline"
              style={{ color: 'var(--text-muted)' }}
            >
              <Trash2 className="w-3 h-3" />
              <span>{t('historyClearBtn')}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {history.map((entry) => (
            <button
              key={entry.fullName}
              type="button"
              onClick={() => onSelectRepo(entry.fullName)}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs cursor-pointer transition-colors hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-default)',
              }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: verdictDotColor(entry.verdict) }}
              />
              <span className="mono font-medium">{entry.fullName}</span>
              <span className="mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {entry.score}
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
