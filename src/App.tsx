import { useCallback, useEffect, useState } from 'react';
import { I18nProvider, useI18n } from './i18n';
import { EnvironmentBanner } from './components/EnvironmentBanner';
import { GitHubCorner } from './components/GitHubCorner';
import { Header, type AppTab } from './components/Header';
import { InspectView } from './components/InspectView';
import { DiscoverView } from './components/DiscoverView';
import { TokenModal, type SettingsModalTab } from './components/TokenModal';
import { getStoredToken, subscribeRateLimit } from './lib/githubApi';
import { hasActiveAiKey } from './lib/aiSearch';
import { applyTheme, getStoredTheme, toggleQuickTheme, type ThemeMode } from './lib/theme';
import type { DiscoverFilters, RateLimitInfo } from './types/github';

function readInitialRoute(): { tab: AppTab; repo: string | null } {
  const params = new URLSearchParams(window.location.search);
  const repo = params.get('repo')?.trim() || null;
  const tabParam = params.get('tab');
  const tab: AppTab = tabParam === 'discover' && !repo ? 'discover' : 'inspect';
  return { tab, repo };
}

function AppShell() {
  const { t } = useI18n();
  const [route, setRoute] = useState(readInitialRoute);
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => getStoredTheme());
  const [rateLimit, setRateLimit] = useState<RateLimitInfo | null>(null);
  const [hasToken, setHasToken] = useState<boolean>(() => Boolean(getStoredToken()));
  const [hasAiKey, setHasAiKey] = useState<boolean>(() => hasActiveAiKey());
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsModalTab>('github');
  const [pendingDiscoverFilters, setPendingDiscoverFilters] = useState<DiscoverFilters | null>(null);

  const openSettingsModal = (tab: SettingsModalTab = 'github') => {
    setSettingsTab(tab);
    setTokenModalOpen(true);
  };

  // Subscribe to GitHub API rate limit updates
  useEffect(() => subscribeRateLimit(setRateLimit), []);

  // Keep theme synced across tabs
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'color-scheme') {
        const next = getStoredTheme();
        setThemeMode(next);
        applyTheme(next);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Browser back/forward navigation support
  useEffect(() => {
    const onPopState = () => setRoute(readInitialRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextTab: AppTab, nextRepo: string | null) => {
    const url = new URL(window.location.href);
    if (nextRepo) {
      url.searchParams.set('repo', nextRepo);
      url.searchParams.delete('tab');
    } else if (nextTab === 'discover') {
      url.searchParams.delete('repo');
      url.searchParams.set('tab', 'discover');
    } else {
      url.searchParams.delete('repo');
      url.searchParams.delete('tab');
    }
    window.history.pushState(null, '', url.toString());
    setRoute({ tab: nextTab, repo: nextRepo });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleToggleTheme = () => {
    setThemeMode((current) => toggleQuickTheme(current));
  };

  return (
    <div className="min-h-screen flex flex-col">
      <GitHubCorner />
      <EnvironmentBanner />
      <Header
        activeTab={route.tab}
        onSelectTab={(tab) => {
          setPendingDiscoverFilters(null);
          navigate(tab, tab === 'inspect' ? route.repo : null);
        }}
        themeMode={themeMode}
        onToggleTheme={handleToggleTheme}
        rateLimit={rateLimit}
        hasToken={hasToken}
        onOpenTokenModal={() => openSettingsModal('github')}
      />

      <main
        className={`flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 transition-[max-width] duration-200 ${
          route.tab === 'discover' ? 'max-w-[1840px]' : 'max-w-7xl'
        }`}
      >
        {route.tab === 'inspect' ? (
          <InspectView
            selectedRepo={route.repo}
            onSelectRepo={(fullName) => navigate('inspect', fullName)}
            onFindSimilar={(similarFilters) => {
              setPendingDiscoverFilters(similarFilters);
              navigate('discover', null);
            }}
            onOpenTokenModal={() => openSettingsModal('github')}
          />
        ) : (
          <DiscoverView
            initialFilters={pendingDiscoverFilters}
            onInspectRepo={(fullName) => navigate('inspect', fullName)}
            onOpenTokenModal={(tab) => openSettingsModal(tab ?? 'github')}
            hasAiKey={hasAiKey}
          />
        )}
      </main>

      <footer
        className="border-t py-5 px-4 text-center text-xs"
        style={{
          borderColor: 'var(--border-muted)',
          color: 'var(--text-muted)',
        }}
      >
        <div
          className={`mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 px-0 sm:px-2 lg:px-4 ${
            route.tab === 'discover' ? 'max-w-[1840px]' : 'max-w-7xl'
          }`}
        >
          <span>
            {t('footerNote')} ·{' '}
            <a
              href="https://github.com/shipbrew"
              target="_blank"
              rel="noreferrer"
              className="font-semibold hover:underline"
              style={{ color: 'var(--accent-blue)' }}
            >
              ShipBrew
            </a>
          </span>
          <span className="mono">{t('footerZeroBackend')}</span>
        </div>
      </footer>

      <TokenModal
        open={tokenModalOpen}
        initialTab={settingsTab}
        onClose={() => setTokenModalOpen(false)}
        onTokenChanged={setHasToken}
        onAiConfigChanged={setHasAiKey}
      />
    </div>
  );
}

export function App() {
  return (
    <I18nProvider>
      <AppShell />
    </I18nProvider>
  );
}
export default App;
