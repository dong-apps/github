import { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Check, Copy, GripVertical } from 'lucide-react';
import { useI18n } from '../i18n';

export function buildBookmarkletCode(baseUrl: string): string {
  const cleanBase = baseUrl.replace(/[?#].*$/, '');
  return `javascript:(function(){var m=location.hostname.match(/(^|\\.)github\\.com$/i)?location.pathname.match(/^\\/([^\\/]+)\\/([^\\/]+)/):null;if(!m){alert('Open any GitHub repository page first, then click this bookmark.');return;}window.open(${JSON.stringify(cleanBase)}+'?repo='+encodeURIComponent(m[1]+'/'+m[2].replace(/\\.git$/i,'')),'_blank');})();`;
}

export function BookmarkletBar() {
  const { t } = useI18n();
  const linkRef = useRef<HTMLAnchorElement>(null);
  const [copied, setCopied] = useState(false);

  const bookmarkletCode = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return buildBookmarkletCode(window.location.origin + window.location.pathname);
  }, []);

  // Attach javascript: URL directly on DOM node to support native bookmark-bar drag without React warnings
  useEffect(() => {
    if (linkRef.current && bookmarkletCode) {
      linkRef.current.setAttribute('href', bookmarkletCode);
    }
  }, [bookmarkletCode]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(bookmarkletCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <section
      className="surface-card rounded-2xl px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        <span
          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
          style={{
            backgroundColor: 'var(--accent-blue-bg)',
            color: 'var(--accent-blue)',
          }}
        >
          <Bookmark className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <div className="text-xs sm:text-sm font-semibold">{t('bookmarkletTitle')}</div>
          <p className="text-xs leading-snug" style={{ color: 'var(--text-secondary)' }}>
            {t('bookmarkletDesc')}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <a
          ref={linkRef}
          onClick={(e) => e.preventDefault()}
          draggable
          title={t('bookmarkletDesc')}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white cursor-grab active:cursor-grabbing select-none shadow-sm"
          style={{ backgroundColor: 'var(--accent-blue)' }}
        >
          <GripVertical className="w-3.5 h-3.5 opacity-80" />
          <span>{t('bookmarkletButton')}</span>
        </a>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-default)',
            color: 'var(--text-secondary)',
          }}
        >
          {copied ? (
            <Check className="w-3.5 h-3.5" style={{ color: 'var(--accent-green)' }} />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          <span>{copied ? t('bookmarkletCopied') : t('bookmarkletCopyCode')}</span>
        </button>
      </div>
    </section>
  );
}
