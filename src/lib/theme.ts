export type ThemeMode = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'color-scheme';

export function getStoredTheme(): ThemeMode {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === 'light' || value === 'dark') return value;
  } catch {
    // ignore
  }
  return 'system';
}

export function applyTheme(mode: ThemeMode): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  const content = mode === 'system' ? 'light dark' : mode;
  if (meta) {
    meta.content = content;
  }
  try {
    if (mode === 'system') {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, mode);
    }
  } catch {
    // ignore
  }
}

export function getResolvedTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') return mode;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function toggleQuickTheme(currentMode: ThemeMode): ThemeMode {
  const resolved = getResolvedTheme(currentMode);
  const target: 'light' | 'dark' = resolved === 'dark' ? 'light' : 'dark';
  const systemDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const systemScheme: 'light' | 'dark' = systemDark ? 'dark' : 'light';

  // If target matches system preference, undo override so site tracks OS again
  const nextMode: ThemeMode = target === systemScheme ? 'system' : target;
  applyTheme(nextMode);
  return nextMode;
}
