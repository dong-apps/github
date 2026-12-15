import { useEffect, useId, useRef, useState } from 'react';
import { Activity, ExternalLink, Loader2, Scale, X } from 'lucide-react';
import { useI18n } from '../i18n';
import type { InspectionResult } from '../types/github';
import { inspectRepository } from '../lib/githubApi';
import { formatCompactNumber, formatRelativeDate } from '../lib/formatters';

interface ComparePkModalProps {
  open: boolean;
  repoNames: string[];
  onClose: () => void;
  onInspectRepo: (fullName: string) => void;
}

export function ComparePkModal({
  open,
  repoNames,
  onClose,
  onInspectRepo,
}: ComparePkModalProps) {
  const { t, locale } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<InspectionResult[]>([]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && repoNames.length >= 2) {
      if (!dialog.open) dialog.showModal();
      setLoading(true);
      let cancelled = false;
      void Promise.allSettled(
        repoNames.slice(0, 3).map((fullName) => {
          const [owner, repo] = fullName.split('/');
          return inspectRepository(owner, repo, false);
        }),
      )
        .then((settled) => {
          if (cancelled) return;
          const ok = settled
            .filter(
              (s): s is PromiseFulfilledResult<InspectionResult> => s.status === 'fulfilled',
            )
            .map((s) => s.value);
          setResults(ok);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      return () => {
        cancelled = true;
      };
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, repoNames]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onCloseEvt = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', onCloseEvt);
    if ('closedBy' in HTMLDialogElement.prototype) {
      return () => dialog.removeEventListener('close', onCloseEvt);
    }
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => { pressedOutside = isOutside(e); };
    const onUp = (e: PointerEvent) => { if (pressedOutside && isOutside(e)) dialog.close(); };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('close', onCloseEvt);
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, [onClose]);

  const maxScore = Math.max(0, ...results.map((r) => r.health.score));
  const maxStars = Math.max(0, ...results.map((r) => r.repo.stargazers_count));

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      style={{ maxWidth: 'min(900px, calc(100vw - 2rem))' }}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Scale className="w-5 h-5" style={{ color: 'var(--accent-blue)' }} />
            <h1 id={titleId} className="text-lg font-bold">
              {t('compareModalTitle')}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label={t('tokenModalClose')}
            className="p-1.5 rounded-lg cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin" style={{ color: 'var(--accent-blue)' }} />
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              {t('compareLoading')}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border-default)' }}>
                  <th className="py-2.5 pr-3 text-left font-semibold" style={{ color: 'var(--text-muted)' }}>
                    —
                  </th>
                  {results.map((r) => (
                    <th key={r.repo.id} className="py-2.5 px-3 text-left min-w-[180px]">
                      <div className="font-bold mono text-xs sm:text-sm" style={{ color: 'var(--accent-blue)' }}>
                        {r.repo.full_name}
                      </div>
                      <div className="text-[11px] font-normal mt-0.5 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                        {r.repo.description || '—'}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-muted)' }}>
                <tr>
                  <td className="py-2.5 pr-3 font-medium" style={{ color: 'var(--text-secondary)' }}>{t('compareRowScore')}</td>
                  {results.map((r) => {
                    const isBest = r.health.score === maxScore && results.length > 1;
                    const color =
                      r.health.verdict === 'healthy'
                        ? 'var(--accent-green)'
                        : r.health.verdict === 'caution'
                          ? 'var(--accent-amber)'
                          : 'var(--accent-red)';
                    return (
                      <td key={r.repo.id} className="py-2.5 px-3 mono font-bold">
                        <span style={{ color }}>{r.health.score}/100</span>
                        {isBest && <span className="ml-1.5 text-[10px]">👑</span>}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium" style={{ color: 'var(--text-secondary)' }}>{t('compareRowStars')}</td>
                  {results.map((r) => (
                    <td key={r.repo.id} className="py-2.5 px-3 mono font-semibold">
                      {formatCompactNumber(r.repo.stargazers_count, locale)}
                      {r.repo.stargazers_count === maxStars && results.length > 1 && <span className="ml-1 text-[10px]">★</span>}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium" style={{ color: 'var(--text-secondary)' }}>{t('compareRowForks')}</td>
                  {results.map((r) => (
                    <td key={r.repo.id} className="py-2.5 px-3 mono">
                      {formatCompactNumber(r.repo.forks_count, locale)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium" style={{ color: 'var(--text-secondary)' }}>{t('compareRowUpdated')}</td>
                  {results.map((r) => (
                    <td key={r.repo.id} className="py-2.5 px-3">
                      {formatRelativeDate(r.repo.pushed_at, locale)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium" style={{ color: 'var(--text-secondary)' }}>{t('compareRowRelease')}</td>
                  {results.map((r) => (
                    <td key={r.repo.id} className="py-2.5 px-3 mono">
                      {r.latestRelease?.tag_name ?? '—'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium" style={{ color: 'var(--text-secondary)' }}>{t('compareRowLicense')}</td>
                  {results.map((r) => (
                    <td key={r.repo.id} className="py-2.5 px-3 mono">
                      {r.repo.license?.spdx_id && r.repo.license.spdx_id !== 'NOASSERTION'
                        ? r.repo.license.spdx_id
                        : '—'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium" style={{ color: 'var(--text-secondary)' }}>{t('compareRowDemo')}</td>
                  {results.map((r) => (
                    <td key={r.repo.id} className="py-2.5 px-3">
                      {r.repo.homepage ? (
                        <a
                          href={r.repo.homepage.startsWith('http') ? r.repo.homepage : `https://${r.repo.homepage}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 hover:underline text-xs font-medium"
                          style={{ color: 'var(--accent-blue)' }}
                        >
                          <span>{t('liveDemoBtn')}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-3" />
                  {results.map((r) => (
                    <td key={r.repo.id} className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => {
                          dialogRef.current?.close();
                          onInspectRepo(r.repo.full_name);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                        style={{ backgroundColor: 'var(--accent-green)' }}
                      >
                        <Activity className="w-3.5 h-3.5" />
                        <span>{t('discoverInspectAction')}</span>
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </dialog>
  );
}
