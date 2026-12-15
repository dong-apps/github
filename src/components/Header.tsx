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
      <div
        className={`mx-auto pl-4 pr-20 sm:pl-6 sm:pr-24 lg:pl-8 h-16 flex items-center justify-between gap-3 transition-[max-width] duration-200 ${
          activeTab === 'discover' ? 'max-w-[1840px]' : 'max-w-7xl'
        }`}
      >
        {/* Brand + Navigation */}
        <div className="flex items-center gap-4 sm:gap-6 min-w-0">
          <button
            type="button"
            onClick={() => onSelectTab('inspect')}
            className="flex items-center gap-2.5 text-left cursor-pointer group shrink-0"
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

          <nav className="flex items-center gap-1 p-1 rounded-lg surface-subtle" aria-label="Primary">
            <button
              type="button"
              onClick={() => onSelectTab('inspect')}
              className="px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              style={{
                backgroundColor: activeTab === 'inspect' ? 'var(--bg-surface)' : 'transparent',
                color: activeTab === 'inspect' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: activeTab === 'inspect' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>{t('navInspect')}</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('discover')}
              className="px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              style={{
                backgroundColor: activeTab === 'discover' ? 'var(--bg-surface)' : 'transparent',
                color: activeTab === 'discover' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: activeTab === 'discover' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>{t('navDiscover')}</span>
            </button>
          </nav>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Language selector */}
          <label className="relative flex items-center">
            <Globe
              className="w-3.5 h-3.5 absolute left-2.5 pointer-events-none"
              style={{ color: 'var(--text-secondary)' }}
            />
            <select
              aria-label="Language"
              value={preference}
              onChange={(e) => setPreference(e.target.value as LocalePreference)}
              className="pl-7 pr-2.5 py-1.5 text-xs rounded-lg border cursor-pointer outline-none focus:ring-2"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-primary)',
              }}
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
            className="p-2 rounded-lg border cursor-pointer transition-colors"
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
            className="px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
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
    </header>
  );
}
