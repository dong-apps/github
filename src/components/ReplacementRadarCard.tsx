import { useEffect, useState } from 'react';
import { Activity, Clock, Loader2, RefreshCw, Star } from 'lucide-react';
import { useI18n } from '../i18n';
import type { GitHubRepo } from '../types/github';
import { buildReplacementSearchQuery } from '../lib/discoverCatalog';
import { searchRepositories } from '../lib/githubApi';
import { formatCompactNumber, formatRelativeDate } from '../lib/formatters';

interface ReplacementRadarCardProps {
  repo: GitHubRepo;
  onInspectRepo: (fullName: string) => void;
}

export function ReplacementRadarCard({ repo, onInspectRepo }: ReplacementRadarCardProps) {
  const { t, locale } = useI18n();
  const [status, setStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  const [items, setItems] = useState<GitHubRepo[]>([]);

  useEffect(() => {
    setStatus('idle');
    setItems([]);
  }, [repo.full_name]);

  const handleLoad = async () => {
    setStatus('loading');
    try {
      const q = buildReplacementSearchQuery(repo);
      const res = await searchRepositories(q, 'stars', 1);
      setItems(
        res.items
          .filter((r) => r.full_name.toLowerCase() !== repo.full_name.toLowerCase())
          .slice(0, 5),
      );
      setStatus('loaded');
    } catch {
      setStatus('error');
    }
  };

  return (
    <section
      className="surface-card rounded-2xl p-5 sm:p-6 border"
      style={{
        borderColor: 'color-mix(in srgb, var(--accent-green) 45%, var(--border-default))',
      }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <RefreshCw className="w-5 h-5" style={{ color: 'var(--accent-green)' }} />
            <h2 className="text-base sm:text-lg font-semibold">{t('replacementTitle')}</h2>
          </div>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t('replacementSubtitle')}
          </p>
        </div>

        {status === 'idle' && (
          <button
            type="button"
            onClick={() => void handleLoad()}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--accent-green)' }}
          >
            {t('replacementLoadBtn')}
          </button>
        )}
      </div>

      {status === 'loading' && (
        <div className="mt-4 flex items-center gap-2 text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
          <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--accent-green)' }} />
          <span>{t('replacementLoading')}</span>
        </div>
      )}

      {status === 'error' && (
        <p className="mt-3 text-xs" style={{ color: 'var(--accent-red)' }}>
          {t('errorGeneric')}
        </p>
      )}

      {status === 'loaded' && (
        <div className="mt-4 space-y-2.5">
          {items.length === 0 ? (
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              {t('replacementEmpty')}
            </p>
          ) : (
            items.map((alt) => (
              <div
                key={alt.id}
                className="rounded-xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-muted)',
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <a
                      href={alt.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm font-semibold mono hover:underline"
                      style={{ color: 'var(--accent-blue)' }}
                    >
                      {alt.full_name}
                    </a>
                    {alt.language && (
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px]"
                        style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
                      >
                        {alt.language}
                      </span>
                    )}
                  </div>
                  <p className="text-xs line-clamp-1 mt-1" style={{ color: 'var(--text-secondary)' }}>
                    {alt.description || '—'}
                  </p>
                  <div className="flex items-center gap-3 text-[11px] mt-1.5" style={{ color: 'var(--text-muted)' }}>
                    <span className="inline-flex items-center gap-1">
                      <Star className="w-3 h-3" style={{ color: 'var(--accent-amber)' }} />
                      {formatCompactNumber(alt.stargazers_count, locale)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatRelativeDate(alt.pushed_at, locale)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectRepo(alt.full_name)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  style={{ backgroundColor: 'var(--accent-green)' }}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>{t('discoverInspectAction')}</span>
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
