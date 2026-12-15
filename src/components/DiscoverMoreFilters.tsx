import { SlidersHorizontal } from 'lucide-react';
import { useI18n } from '../i18n';
import type {
  CreatedWithinPreset,
  DiscoverFilters,
  PlatformPreset,
} from '../types/github';

interface DiscoverMoreFiltersProps {
  open: boolean;
  onToggleOpen: () => void;
  filters: DiscoverFilters;
  onChange: (updater: (prev: DiscoverFilters) => DiscoverFilters) => void;
}

const PLATFORMS: Array<{ id: PlatformPreset; label: string }> = [
  { id: 'any', label: 'Any' },
  { id: 'macos', label: 'macOS' },
  { id: 'windows', label: 'Windows' },
  { id: 'linux', label: 'Linux' },
  { id: 'docker', label: 'Docker / Self-Hosted' },
  { id: 'web', label: 'Web App' },
  { id: 'android', label: 'Android' },
];

export function DiscoverMoreFilters({
  open,
  onToggleOpen,
  filters,
  onChange,
}: DiscoverMoreFiltersProps) {
  const { t } = useI18n();

  const activeAdvancedCount =
    (filters.platform !== 'any' ? 1 : 0) +
    (filters.hasHomepageOnly ? 1 : 0) +
    (filters.createdWithin !== 'any' ? 1 : 0) +
    (filters.minStars.trim() || filters.maxStars.trim() ? 1 : 0) +
    (filters.excludeKeywords.trim() ? 1 : 0) +
    (filters.ownerFilter.trim() ? 1 : 0);

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={onToggleOpen}
        className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:underline"
        style={{ color: 'var(--accent-blue)' }}
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        <span>{open ? t('moreFiltersHide') : t('moreFiltersShow')}</span>
        {activeAdvancedCount > 0 && (
          <span
            className="px-1.5 py-0.5 rounded-full text-[10px] font-bold text-white"
            style={{ backgroundColor: 'var(--accent-blue)' }}
          >
            {activeAdvancedCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="rounded-xl p-4 border space-y-4"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-muted)',
          }}
        >
          {/* #09 Platform Pills */}
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              {t('filterPlatformLabel')}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PLATFORMS.map((p) => {
                const active = filters.platform === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChange((f) => ({ ...f, platform: p.id }))}
                    className="px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-blue)' : 'var(--bg-surface)',
                      borderColor: active ? 'var(--accent-blue)' : 'var(--border-default)',
                      color: active ? '#ffffff' : 'var(--text-primary)',
                    }}
                  >
                    {p.id === 'any' ? t('filterPlatformAny') : p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* #13 Project Age */}
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('filterCreatedLabel')}
              </label>
              <select
                value={filters.createdWithin}
                onChange={(e) =>
                  onChange((f) => ({
                    ...f,
                    createdWithin: e.target.value as CreatedWithinPreset,
                    trendingWindow: 'none',
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="any">{t('filterCreatedAny')}</option>
                <option value="7d">{t('filterCreated7d')}</option>
                <option value="30d">{t('filterCreated30d')}</option>
                <option value="365d">{t('filterCreated365d')}</option>
                <option value="mature3y">{t('filterCreatedMature')}</option>
              </select>
            </div>

            {/* #14 Custom Min / Max Stars */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {t('filterMinStarsLabel')}
                </label>
                <input
                  type="number"
                  min={0}
                  value={filters.minStars}
                  onChange={(e) => onChange((f) => ({ ...f, minStars: e.target.value }))}
                  placeholder="200"
                  className="w-full px-2.5 py-2 rounded-lg border text-xs outline-none mono"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {t('filterMaxStarsLabel')}
                </label>
                <input
                  type="number"
                  min={0}
                  value={filters.maxStars}
                  onChange={(e) => onChange((f) => ({ ...f, maxStars: e.target.value }))}
                  placeholder="5000"
                  className="w-full px-2.5 py-2 rounded-lg border text-xs outline-none mono"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            </div>

            {/* #14 Exclude Keywords */}
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('filterExcludeLabel')}
              </label>
              <input
                type="text"
                value={filters.excludeKeywords}
                onChange={(e) => onChange((f) => ({ ...f, excludeKeywords: e.target.value }))}
                placeholder={t('filterExcludePlaceholder')}
                className="w-full px-3 py-2 rounded-lg border text-xs outline-none mono"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            {/* #14 Owner / Org Filter */}
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                {t('filterOwnerLabel')}
              </label>
              <input
                type="text"
                value={filters.ownerFilter}
                onChange={(e) => onChange((f) => ({ ...f, ownerFilter: e.target.value }))}
                placeholder={t('filterOwnerPlaceholder')}
                className="w-full px-3 py-2 rounded-lg border text-xs outline-none mono"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          </div>

          {/* #12 Live Demo / Homepage Filter */}
          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
            <input
              type="checkbox"
              checked={filters.hasHomepageOnly}
              onChange={(e) => onChange((f) => ({ ...f, hasHomepageOnly: e.target.checked }))}
              className="w-4 h-4 rounded"
            />
            <span>{t('filterHasHomepage')}</span>
          </label>
        </div>
      )}
    </div>
  );
}
