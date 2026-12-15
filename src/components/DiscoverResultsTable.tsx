import { useMemo, useState } from 'react';
import { Activity, ArrowUpDown, ExternalLink, EyeOff, Globe } from 'lucide-react';
import { useI18n } from '../i18n';
import type { GitHubRepo } from '../types/github';
import { formatCompactNumber, formatRelativeDate } from '../lib/formatters';

type SortCol = 'stars' | 'forks' | 'updated' | 'name';

interface DiscoverResultsTableProps {
  items: GitHubRepo[];
  selectedForPk: string[];
  seenSet: Set<string>;
  translations: Record<string, string>;
  onTogglePk: (fullName: string) => void;
  onInspectRepo: (fullName: string) => void;
  onDismissRepo: (fullName: string) => void;
}

export function DiscoverResultsTable({
  items,
  selectedForPk,
  seenSet,
  translations,
  onTogglePk,
  onInspectRepo,
  onDismissRepo,
}: DiscoverResultsTableProps) {
  const { t, locale } = useI18n();
  const [sortCol, setSortCol] = useState<SortCol>('stars');
  const [asc, setAsc] = useState(false);

  const toggleSort = (col: SortCol) => {
    if (sortCol === col) setAsc((prev) => !prev);
    else {
      setSortCol(col);
      setAsc(col === 'name');
    }
  };

  const sorted = useMemo(() => {
    const copy = [...items];
    copy.sort((a, b) => {
      let diff = 0;
      if (sortCol === 'stars') diff = a.stargazers_count - b.stargazers_count;
      else if (sortCol === 'forks') diff = a.forks_count - b.forks_count;
      else if (sortCol === 'updated') diff = Date.parse(a.pushed_at) - Date.parse(b.pushed_at);
      else diff = a.full_name.localeCompare(b.full_name);
      return asc ? diff : -diff;
    });
    return copy;
  }, [items, sortCol, asc]);

  return (
    <div className="surface-card rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm border-collapse">
          <thead>
            <tr
              className="border-b text-left text-xs"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-secondary)',
              }}
            >
              <th className="py-2.5 px-3 w-10">PK</th>
              <th className="py-2.5 px-3">
                <button type="button" onClick={() => toggleSort('name')} className="inline-flex items-center gap-1 font-semibold cursor-pointer">
                  <span>{t('tableColRepo')}</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-3">{t('tableColLang')}</th>
              <th className="py-2.5 px-3">
                <button type="button" onClick={() => toggleSort('stars')} className="inline-flex items-center gap-1 font-semibold cursor-pointer">
                  <span>{t('tableColStars')}</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-3 hidden md:table-cell">
                <button type="button" onClick={() => toggleSort('forks')} className="inline-flex items-center gap-1 font-semibold cursor-pointer">
                  <span>{t('tableColForks')}</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-3">
                <button type="button" onClick={() => toggleSort('updated')} className="inline-flex items-center gap-1 font-semibold cursor-pointer">
                  <span>{t('tableColUpdated')}</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-3 hidden lg:table-cell">{t('tableColLicense')}</th>
              <th className="py-2.5 px-3 text-right">{t('tableColActions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border-muted)' }}>
            {sorted.map((repo) => {
              const checked = selectedForPk.includes(repo.full_name);
              const seen = seenSet.has(repo.full_name.toLowerCase());
              const desc = translations[repo.full_name] || repo.description || '—';
              return (
                <tr key={repo.id} className="hover:opacity-95">
                  <td className="py-2.5 px-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && selectedForPk.length >= 3}
                      onChange={() => onTogglePk(repo.full_name)}
                      className="w-3.5 h-3.5 rounded cursor-pointer"
                    />
                  </td>
                  <td className="py-2.5 px-3 max-w-xs">
                    <div className="flex items-center gap-1.5">
                      <a
                        href={repo.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold mono hover:underline truncate"
                        style={{ color: 'var(--accent-blue)' }}
                      >
                        {repo.full_name}
                      </a>
                      {seen && (
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px]"
                          style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
                        >
                          {t('seenBadge')}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {desc}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {repo.language || '—'}
                  </td>
                  <td className="py-2.5 px-3 mono font-semibold">
                    {formatCompactNumber(repo.stargazers_count, locale)}
                  </td>
                  <td className="py-2.5 px-3 mono hidden md:table-cell" style={{ color: 'var(--text-secondary)' }}>
                    {formatCompactNumber(repo.forks_count, locale)}
                  </td>
                  <td className="py-2.5 px-3 text-xs whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                    {formatRelativeDate(repo.pushed_at, locale)}
                  </td>
                  <td className="py-2.5 px-3 mono text-xs hidden lg:table-cell" style={{ color: 'var(--text-secondary)' }}>
                    {repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION' ? repo.license.spdx_id : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {repo.homepage && (
                        <a
                          href={repo.homepage.startsWith('http') ? repo.homepage : `https://${repo.homepage}`}
                          target="_blank"
                          rel="noreferrer"
                          title={t('liveDemoBtn')}
                          className="p-1.5 rounded-lg border"
                          style={{ borderColor: 'var(--border-default)', color: 'var(--accent-blue)' }}
                        >
                          <Globe className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onInspectRepo(repo.full_name)}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                        style={{ backgroundColor: 'var(--accent-green)' }}
                      >
                        <Activity className="w-3 h-3" />
                        <span className="hidden sm:inline">{t('discoverInspectAction')}</span>
                      </button>
                      <button
                        type="button"
                        title={t('dismissRepoTitle')}
                        onClick={() => onDismissRepo(repo.full_name)}
                        className="p-1.5 rounded-lg border cursor-pointer"
                        style={{ borderColor: 'var(--border-muted)', color: 'var(--text-muted)' }}
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={repo.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-lg"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
