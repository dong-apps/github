import { useState } from 'react';
import { Flame, Heart, LayoutGrid, Repeat, Search } from 'lucide-react';
import { useI18n } from '../i18n';
import type { DiscoverFilters, TrendingWindow } from '../types/github';
import {
  buildAlternativeFilters,
  buildTrendingFilters,
  CATEGORY_SHELVES,
  FEATURED_ALTERNATIVES,
  type CategoryShelf,
} from '../lib/discoverCatalog';
import { DEFAULT_DISCOVER_FILTERS } from '../lib/searchQuery';
import { buildForYouFilters } from '../lib/discoverStorage';

export type DiscoverExploreMode = 'shelves' | 'trending' | 'alternatives' | 'foryou';

interface DiscoverShelvesBarProps {
  currentLanguage: string;
  activeTrending: TrendingWindow;
  onApplyFilters: (next: DiscoverFilters, meta?: { forYouText?: string }) => void;
}

export function DiscoverShelvesBar({
  currentLanguage,
  activeTrending,
  onApplyFilters,
}: DiscoverShelvesBarProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<DiscoverExploreMode>('shelves');
  const [altInput, setAltInput] = useState('');
  const [forYouNotice, setForYouNotice] = useState<string | null>(null);

  const shelfLabel = (id: CategoryShelf['id']): string => {
    const map: Record<CategoryShelf['id'], Parameters<typeof t>[0]> = {
      paidAlternatives: 'shelfPaidAlternatives',
      pdfDocs: 'shelfPdfDocs',
      aiAgents: 'shelfAiAgents',
      selfHosted: 'shelfSelfHosted',
      desktopApps: 'shelfDesktopApps',
      cliGems: 'shelfCliGems',
      mediaTools: 'shelfMediaTools',
      designDiagrams: 'shelfDesignDiagrams',
      privacySecurity: 'shelfPrivacySecurity',
      notesPkm: 'shelfNotesPkm',
      devStarters: 'shelfDevStarters',
      productivity: 'shelfProductivity',
    };
    return t(map[id]);
  };

  const handleForYou = () => {
    setMode('foryou');
    const info = buildForYouFilters();
    const note = info.hasSignals
      ? t('forYouBannerWithSignals', {
          lang: info.topLanguage || 'All',
          topics: info.topTopics.join(', ') || 'open-source',
        })
      : t('forYouBannerNoSignals');
    setForYouNotice(note);
    onApplyFilters(info.filters, { forYouText: note });
  };

  const handleAltSubmit = (brand?: string) => {
    const raw = (brand ?? altInput).trim();
    if (!raw) return;
    if (brand) setAltInput(brand);
    onApplyFilters(buildAlternativeFilters(raw));
  };

  return (
    <section className="surface-card rounded-2xl p-4 sm:p-5 space-y-3.5">
      {/* Mode Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setMode('shelves')}
          className="px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border"
          style={{
            backgroundColor: mode === 'shelves' ? 'var(--accent-blue-bg)' : 'var(--bg-subtle)',
            borderColor: mode === 'shelves' ? 'var(--accent-blue)' : 'var(--border-muted)',
            color: mode === 'shelves' ? 'var(--accent-blue)' : 'var(--text-secondary)',
          }}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>{t('discoverModeBrowse')}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('trending');
            onApplyFilters(buildTrendingFilters('week', currentLanguage));
          }}
          className="px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border"
          style={{
            backgroundColor: mode === 'trending' ? 'var(--accent-amber-bg)' : 'var(--bg-subtle)',
            borderColor: mode === 'trending' ? 'var(--accent-amber)' : 'var(--border-muted)',
            color: mode === 'trending' ? 'var(--accent-amber)' : 'var(--text-secondary)',
          }}
        >
          <Flame className="w-3.5 h-3.5" />
          <span>{t('discoverModeTrending')}</span>
        </button>

        <button
          type="button"
          onClick={() => setMode('alternatives')}
          className="px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border"
          style={{
            backgroundColor: mode === 'alternatives' ? 'var(--accent-green-bg)' : 'var(--bg-subtle)',
            borderColor: mode === 'alternatives' ? 'var(--accent-green)' : 'var(--border-muted)',
            color: mode === 'alternatives' ? 'var(--accent-green)' : 'var(--text-secondary)',
          }}
        >
          <Repeat className="w-3.5 h-3.5" />
          <span>{t('discoverModeAlternatives')}</span>
        </button>

        <button
          type="button"
          onClick={handleForYou}
          className="px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border"
          style={{
            backgroundColor: mode === 'foryou' ? 'var(--accent-purple-bg)' : 'var(--bg-subtle)',
            borderColor: mode === 'foryou' ? 'var(--accent-purple)' : 'var(--border-muted)',
            color: mode === 'foryou' ? 'var(--accent-purple)' : 'var(--text-secondary)',
          }}
        >
          <Heart className="w-3.5 h-3.5" />
          <span>{t('discoverModeForYou')}</span>
        </button>
      </div>

      {/* Mode 1: App-Store Category Shelves (#02) */}
      {mode === 'shelves' && (
        <div className="flex flex-wrap gap-2">
          {CATEGORY_SHELVES.map((shelf) => (
            <button
              key={shelf.id}
              type="button"
              onClick={() =>
                onApplyFilters({ ...DEFAULT_DISCOVER_FILTERS, ...shelf.filters })
              }
              className="px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-primary)',
              }}
            >
              <span>{shelf.emoji}</span>
              <span>{shelfLabel(shelf.id)}</span>
            </button>
          ))}
        </div>
      )}

      {/* Mode 2: Time-Based Trending Leaderboards (#01) */}
      {mode === 'trending' && (
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'today', label: t('trendingToday') },
              { id: 'week', label: t('trendingWeek') },
              { id: 'month', label: t('trendingMonth') },
            ] as const
          ).map((item) => {
            const active = activeTrending === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onApplyFilters(buildTrendingFilters(item.id, currentLanguage))}
                className="px-3.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent-amber)' : 'var(--bg-canvas)',
                  borderColor: active ? 'var(--accent-amber)' : 'var(--border-default)',
                  color: active ? '#ffffff' : 'var(--text-primary)',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Mode 3: Paid Software -> Open-Source Alternatives (#06) */}
      {mode === 'alternatives' && (
        <div className="space-y-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAltSubmit();
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              value={altInput}
              onChange={(e) => setAltInput(e.target.value)}
              placeholder={t('altInputPlaceholder')}
              className="flex-1 px-3.5 py-2 rounded-xl border text-xs sm:text-sm outline-none focus:ring-2"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-primary)',
              }}
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--accent-green)' }}
            >
              <Search className="w-3.5 h-3.5" />
              <span>{t('altSubmitBtn')}</span>
            </button>
          </form>
          <div className="flex flex-wrap gap-1.5">
            {FEATURED_ALTERNATIVES.map((brand) => (
              <button
                key={brand}
                type="button"
                onClick={() => handleAltSubmit(brand)}
                className="px-2.5 py-1 rounded-full border text-xs font-medium cursor-pointer hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-muted)',
                  color: 'var(--text-primary)',
                }}
              >
                {brand}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mode 4: Local "For You" Behavior Profile (#03) */}
      {mode === 'foryou' && forYouNotice && (
        <div
          className="px-3.5 py-2.5 rounded-xl border text-xs leading-relaxed"
          style={{
            backgroundColor: 'var(--accent-purple-bg)',
            borderColor: 'color-mix(in srgb, var(--accent-purple) 35%, transparent)',
            color: 'var(--text-primary)',
          }}
        >
          {forYouNotice}
        </div>
      )}
    </section>
  );
}
