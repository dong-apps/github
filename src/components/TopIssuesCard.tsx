import { useEffect, useState } from 'react';
import { AlertCircle, ExternalLink, Loader2, MessageSquare, ThumbsUp } from 'lucide-react';
import { useI18n } from '../i18n';
import type { GitHubIssue, GitHubRepo } from '../types/github';
import { fetchTopUpvotedIssues } from '../lib/githubApi';
import { formatCompactNumber, formatRelativeDate } from '../lib/formatters';

interface TopIssuesCardProps {
  repo: GitHubRepo;
}

export function TopIssuesCard({ repo }: TopIssuesCardProps) {
  const { t, locale } = useI18n();
  const [status, setStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  const [issues, setIssues] = useState<GitHubIssue[]>([]);

  // Reset when inspected repo changes
  useEffect(() => {
    setStatus('idle');
    setIssues([]);
  }, [repo.full_name]);

  const handleLoad = async () => {
    setStatus('loading');
    try {
      const items = await fetchTopUpvotedIssues(repo.owner.login, repo.name);
      setIssues(items);
      setStatus('loaded');
    } catch {
      setStatus('error');
    }
  };

  return (
    <section className="surface-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <AlertCircle className="w-5 h-5" style={{ color: 'var(--accent-amber)' }} />
            <h2 className="text-base sm:text-lg font-semibold">{t('topIssuesTitle')}</h2>
          </div>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t('topIssuesSubtitle')}
          </p>
        </div>

        {status === 'idle' && (
          <button
            type="button"
            onClick={() => void handleLoad()}
            className="px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer shrink-0 transition-colors hover:opacity-90"
            style={{
              backgroundColor: 'var(--accent-amber-bg)',
              borderColor: 'color-mix(in srgb, var(--accent-amber) 40%, transparent)',
              color: 'var(--accent-amber)',
            }}
          >
            {t('topIssuesLoadBtn')}
          </button>
        )}
      </div>

      {status === 'loading' && (
        <div className="mt-4 flex items-center gap-2 text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
          <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--accent-amber)' }} />
          <span>{t('topIssuesLoading')}</span>
        </div>
      )}

      {status === 'error' && (
        <div className="mt-4 flex items-center justify-between gap-3 text-xs sm:text-sm" style={{ color: 'var(--accent-red)' }}>
          <span>{t('topIssuesError')}</span>
          <button
            type="button"
            onClick={() => void handleLoad()}
            className="underline cursor-pointer"
          >
            {t('inspectRefresh')}
          </button>
        </div>
      )}

      {status === 'loaded' && (
        <div className="mt-4">
          {issues.length === 0 ? (
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              {t('topIssuesEmpty')}
            </p>
          ) : (
            <div className="space-y-2.5">
              {issues.map((issue) => {
                const upvotes = issue.reactions?.['+1'] ?? issue.reactions?.total_count ?? 0;
                return (
                  <a
                    key={issue.id}
                    href={issue.html_url}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-xl p-3.5 border transition-colors hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-muted)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="mono text-xs" style={{ color: 'var(--text-muted)' }}>
                            #{issue.number}
                          </span>
                          <span className="text-xs sm:text-sm font-semibold leading-snug">
                            {issue.title}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-2.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold"
                            style={{
                              backgroundColor: 'var(--accent-amber-bg)',
                              color: 'var(--accent-amber)',
                            }}
                          >
                            <ThumbsUp className="w-3 h-3" />
                            {formatCompactNumber(upvotes, locale)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="w-3 h-3" />
                            {t('topIssuesComments', { count: issue.comments })}
                          </span>
                          <span>{formatRelativeDate(issue.updated_at, locale)}</span>
                          {issue.labels.slice(0, 3).map((label) => (
                            <span
                              key={label.id}
                              className="px-2 py-0.5 rounded-full text-[11px]"
                              style={{
                                backgroundColor: 'var(--bg-subtle)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              {label.name}
                            </span>
                          ))}
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--text-muted)' }} />
                    </div>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
