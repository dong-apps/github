import { useState } from 'react';
import { ArrowUpRight, GitCompare, GitFork, Sparkles, Star } from 'lucide-react';
import { useI18n } from '../i18n';
import type { ForkCandidate, ForkCompareResult, GitHubRepo } from '../types/github';
import { compareForkWithUpstream } from '../lib/githubApi';
import { formatCompactNumber, formatRelativeDate } from '../lib/formatters';

interface ForkRadarCardProps {
  repo: GitHubRepo;
  candidates: ForkCandidate[];
  onInspectFork: (fullName: string) => void;
}

export function ForkRadarCard({ repo, candidates, onInspectFork }: ForkRadarCardProps) {
  const { t, locale } = useI18n();
  const [comparisons, setComparisons] = useState<
    Record<string, { status: 'loading' | 'done' | 'error'; data?: ForkCompareResult }>
  >({});

  const handleCompare = async (candidate: ForkCandidate) => {
    const key = candidate.fork.full_name;
    setComparisons((prev) => ({ ...prev, [key]: { status: 'loading' } }));
    try {
      const data = await compareForkWithUpstream(
        repo.full_name,
        repo.default_branch,
        candidate.fork.owner.login,
        candidate.fork.default_branch,
      );
      setComparisons((prev) => ({ ...prev, [key]: { status: 'done', data } }));
    } catch {
      setComparisons((prev) => ({ ...prev, [key]: { status: 'error' } }));
    }
  };

  return (
    <section className="surface-card rounded-2xl p-5 sm:p-6">
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-1">
          <GitFork className="w-5 h-5" style={{ color: 'var(--accent-purple)' }} />
          <h2 className="text-base sm:text-lg font-semibold">{t('forkCardTitle')}</h2>
        </div>
        <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
          {t('forkCardSubtitle')}
        </p>
      </div>

      {candidates.length === 0 ? (
        <div
          className="rounded-xl p-4 border text-sm"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-muted)',
          }}
        >
          <p className="font-medium mb-0.5">{t('forkEmptyTitle')}</p>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {t('forkEmptyDesc')}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {candidates.map((candidate) => {
            const { fork } = candidate;
            const comp = comparisons[fork.full_name];
            return (
              <div
                key={fork.id}
                className="rounded-xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  backgroundColor: candidate.isFresherThanUpstream
                    ? 'color-mix(in srgb, var(--accent-purple-bg) 55%, var(--bg-canvas))'
                    : 'var(--bg-canvas)',
                  borderColor: candidate.isFresherThanUpstream
                    ? 'color-mix(in srgb, var(--accent-purple) 35%, var(--border-default))'
                    : 'var(--border-muted)',
                }}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <img
                      src={fork.owner.avatar_url}
                      alt=""
                      className="w-5 h-5 rounded-full shrink-0"
                      loading="lazy"
                    />
                    <a
                      href={fork.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm font-semibold mono hover:underline truncate inline-flex items-center gap-1"
                      style={{ color: 'var(--accent-blue)' }}
                    >
                      <span>{fork.full_name}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                    </a>
                    {candidate.isFresherThanUpstream && (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold"
                        style={{
                          backgroundColor: 'var(--accent-purple-bg)',
                          color: 'var(--accent-purple)',
                        }}
                      >
                        <Sparkles className="w-3 h-3" />
                        {t('forkFresherBadge', { days: candidate.daysAheadOfUpstream })}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <span className="inline-flex items-center gap-1">
                      <Star className="w-3.5 h-3.5" />
                      {formatCompactNumber(fork.stargazers_count, locale)}
                    </span>
                    <span>
                      {t('forkUpdatedAt', { date: formatRelativeDate(fork.pushed_at, locale) })}
                    </span>
                    {comp?.status === 'done' && comp.data && (
                      <a
                        href={comp.data.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="mono font-medium hover:underline"
                        style={{ color: comp.data.ahead_by > 0 ? 'var(--accent-green)' : 'var(--text-secondary)' }}
                      >
                        {comp.data.ahead_by === 0 && comp.data.behind_by === 0
                          ? t('forkEven')
                          : t('forkAheadBehind', {
                              ahead: comp.data.ahead_by,
                              behind: comp.data.behind_by,
                            })}
                      </a>
                    )}
                    {comp?.status === 'error' && (
                      <span style={{ color: 'var(--text-muted)' }}>{t('forkCompareError')}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!comp && (
                    <button
                      type="button"
                      onClick={() => handleCompare(candidate)}
                      className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-default)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <GitCompare className="w-3.5 h-3.5" />
                      <span>{t('forkCompareBtn')}</span>
                    </button>
                  )}
                  {comp?.status === 'loading' && (
                    <span className="text-xs px-2.5 py-1.5" style={{ color: 'var(--text-muted)' }}>
                      {t('forkComparing')}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onInspectFork(fork.full_name)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer text-white"
                    style={{ backgroundColor: 'var(--accent-blue)' }}
                  >
                    {t('forkInspectBtn')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
