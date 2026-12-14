import { Activity, Compass, Globe, KeyRound, Moon, Sun } from 'lucide-react';
import { SUPPORTED_LOCALES, useI18n, type LocalePreference } from '../i18n';
import type { RateLimitInfo } from '../types/github';
import { getResolvedTheme, type ThemeMode } from '../lib/theme';

export type AppTab = 'inspect' | 'discover';

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  rateLimit: RateLimitInfo | null;
  hasToken: boolean;
  onOpenTokenModal: () => void;
}

export function Header({
  activeTab,
  onSelectTab,
  themeMode,
  onToggleTheme,
  rateLimit,
  hasToken,
  onOpenTokenModal,
}: HeaderProps) {
  const { t, preference, setPreference } = useI18n();
  const resolvedTheme = getResolvedTheme(themeMode);

  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-surface) 90%, transparent)',
        borderColor: 'var(--border-default)',
      }}
    >
      <div className="max-w-6xl mx-auto pl-4 pr-16 sm:pl-6 sm:pr-20 xl:px-6 min-h-16 flex flex-col items-stretch gap-2 py-2 sm:h-16 sm:flex-row sm:items-center sm:gap-6 sm:py-0">
        <button
          type="button"
          onClick={() => onSelectTab('inspect')}
          className="flex shrink-0 items-center gap-2.5 text-left cursor-pointer group"
        >
          <span
            className="w-8 h-8 rounded-lg flex items-center justify-center border"
            style={{
              backgroundColor: 'var(--bg-inset)',
              borderColor: 'var(--border-default)',
            }}
          >
            <Activity className="w-4.5 h-4.5" style={{ color: 'var(--accent-green)' }} />
          </span>
          <span className="font-semibold tracking-tight text-base sm:text-lg">
            {t('appName')}
          </span>
        </button>

        <div className="flex w-full min-w-0 flex-nowrap items-center justify-between gap-1 sm:flex-1 sm:gap-3">
          <nav
            className="flex shrink-0 items-center gap-0 p-0.5 rounded-lg surface-subtle sm:gap-1 sm:p-1"
            aria-label="Primary"
          >
            <button
              type="button"
              onClick={() => onSelectTab('inspect')}
              className="px-0.5 sm:px-3 py-1 sm:py-1.5 rounded-md text-[11px] sm:text-sm font-medium flex items-center gap-0 sm:gap-1.5 transition-colors cursor-pointer"
              style={{
                backgroundColor: activeTab === 'inspect' ? 'var(--bg-surface)' : 'transparent',
                color: activeTab === 'inspect' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: activeTab === 'inspect' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              <Activity className="hidden sm:block w-3.5 h-3.5" />
              <span>{t('navInspect')}</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('discover')}
              className="px-0.5 sm:px-3 py-1 sm:py-1.5 rounded-md text-[11px] sm:text-sm font-medium flex items-center gap-0 sm:gap-1.5 transition-colors cursor-pointer"
              style={{
                backgroundColor: activeTab === 'discover' ? 'var(--bg-surface)' : 'transparent',
                color: activeTab === 'discover' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: activeTab === 'discover' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              <Compass className="hidden sm:block w-3.5 h-3.5" />
              <span>{t('navDiscover')}</span>
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-1 sm:ml-auto sm:gap-2">
            {/* Language selector */}
            <label
              title="Language"
              className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border cursor-pointer focus-within:ring-2 sm:h-9 sm:w-9"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-secondary)',
              }}
            >
              <Globe className="w-4 h-4 pointer-events-none" />
              <select
                aria-label="Language"
                value={preference}
                onChange={(e) => setPreference(e.target.value as LocalePreference)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              >
                <option value="auto">{t('langAuto')}</option>
                {SUPPORTED_LOCALES.map((loc) => (
                  <option key={loc.code} value={loc.code}>
                    {loc.nativeName}
                  </option>
                ))}
              </select>
            </label>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              title={resolvedTheme === 'dark' ? t('themeLight') : t('themeDark')}
              aria-label={resolvedTheme === 'dark' ? t('themeLight') : t('themeDark')}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border cursor-pointer transition-colors sm:h-9 sm:w-9"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-primary)',
              }}
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {/* Token / Rate limit button */}
            <button
              type="button"
              onClick={onOpenTokenModal}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-xs font-medium cursor-pointer transition-colors sm:h-9 sm:w-9"
              style={{
                backgroundColor: hasToken ? 'var(--accent-green-bg)' : 'var(--bg-subtle)',
                borderColor: hasToken ? 'var(--accent-green)' : 'var(--border-default)',
                color: hasToken ? 'var(--accent-green)' : 'var(--text-secondary)',
              }}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span className="hidden md:inline mono">
                {rateLimit
                  ? t('apiQuotaLabel', { remaining: rateLimit.remaining, limit: rateLimit.limit })
                  : hasToken
                    ? t('apiQuotaAuthed')
                    : t('tokenBtn')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
