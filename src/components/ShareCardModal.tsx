import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Image as ImageIcon, Loader2, X } from 'lucide-react';
import { useI18n } from '../i18n';
import type { InspectionResult } from '../types/github';
import {
  buildReadmeBadgeMarkdown,
  buildShareUrl,
  renderHealthCardPng,
} from '../lib/cardExporter';
import { triggerBlobDownload } from '../lib/filePackager';

interface ShareCardModalProps {
  open: boolean;
  result: InspectionResult | null;
  verdictTitle: string;
  onClose: () => void;
}

export function ShareCardModal({
  open,
  result,
  verdictTitle,
  onClose,
}: ShareCardModalProps) {
  const { t, locale } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [rendering, setRendering] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [copiedImg, setCopiedImg] = useState(false);
  const [copiedBadge, setCopiedBadge] = useState(false);

  const shareUrl = useMemo(() => {
    if (!result || typeof window === 'undefined') return '';
    return buildShareUrl(result.repo.full_name, window.location.href);
  }, [result]);

  const badgeMarkdown = useMemo(() => {
    if (!result || !shareUrl) return '';
    return buildReadmeBadgeMarkdown(result, shareUrl);
  }, [result, shareUrl]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && result) {
      if (!dialog.open) dialog.showModal();
      setCopiedImg(false);
      setCopiedBadge(false);
      setRendering(true);

      let cancelled = false;
      void renderHealthCardPng(
        result,
        {
          verdictTitle,
          scoreLabel: t('scoreLabel'),
          starsLabel: t('shareStarsLabel'),
          forksLabel: t('shareForksLabel'),
          licenseLabel: t('shareLicenseLabel'),
          releaseLabel: t('shareReleaseLabel'),
          updatedLabel: t('shareUpdatedLabel'),
          noRelease: t('shareNoRelease'),
          noLicense: t('shareNoLicense'),
        },
        locale,
        shareUrl,
      )
        .then(({ blob, dataUrl }) => {
          if (!cancelled) {
            setPngBlob(blob);
            setPreviewUrl(dataUrl);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setPngBlob(null);
            setPreviewUrl(null);
          }
        })
        .finally(() => {
          if (!cancelled) setRendering(false);
        });

      return () => {
        cancelled = true;
      };
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, result, verdictTitle, locale, shareUrl, t]);

  // Native dialog close listener + light-dismiss fallback for browsers without closedby
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    if ('closedBy' in HTMLDialogElement.prototype) {
      return () => {
        dialog.removeEventListener('close', handleClose);
      };
    }

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [onClose]);

  const handleDownloadPng = () => {
    if (!pngBlob || !result) return;
    const safeName = result.repo.full_name.replace('/', '-');
    triggerBlobDownload(pngBlob, `repopulse-${safeName}.png`);
  };

  const handleCopyImage = async () => {
    if (!pngBlob) return;
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
        setCopiedImg(true);
        setTimeout(() => setCopiedImg(false), 1800);
      } else {
        handleDownloadPng();
      }
    } catch {
      handleDownloadPng();
    }
  };

  const handleCopyBadge = async () => {
    if (!badgeMarkdown) return;
    try {
      await navigator.clipboard.writeText(badgeMarkdown);
      setCopiedBadge(true);
      setTimeout(() => setCopiedBadge(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      style={{ maxWidth: 'min(680px, calc(100vw - 2rem))' }}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span
              className="w-9 h-9 rounded-lg flex items-center justify-center"
              style={{
                backgroundColor: 'var(--accent-green-bg)',
                color: 'var(--accent-green)',
              }}
            >
              <ImageIcon className="w-4.5 h-4.5" />
            </span>
            <div>
              <h1 id={titleId} className="text-lg font-semibold">
                {t('shareModalTitle')}
              </h1>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {t('shareModalDesc')}
              </p>
            </div>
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

        {/* Live PNG Preview */}
        <div
          className="rounded-xl overflow-hidden border aspect-[1200/630] flex items-center justify-center"
          style={{
            backgroundColor: 'var(--bg-inset)',
            borderColor: 'var(--border-default)',
          }}
        >
          {rendering ? (
            <Loader2 className="w-7 h-7 animate-spin" style={{ color: 'var(--accent-blue)' }} />
          ) : previewUrl ? (
            <img
              src={previewUrl}
              alt={result?.repo.full_name ?? 'Health Card'}
              className="w-full h-full object-contain"
            />
          ) : null}
        </div>

        {/* Image Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={!pngBlob}
            onClick={handleDownloadPng}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent-green)' }}
          >
            <Download className="w-4 h-4" />
            <span>{t('shareDownloadPng')}</span>
          </button>

          <button
            type="button"
            disabled={!pngBlob}
            onClick={() => void handleCopyImage()}
            className="px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            {copiedImg ? (
              <Check className="w-4 h-4" style={{ color: 'var(--accent-green)' }} />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            <span>{copiedImg ? t('shareImageCopied') : t('shareCopyImage')}</span>
          </button>
        </div>

        {/* README Markdown Badge */}
        <div className="pt-3 border-t space-y-1.5" style={{ borderColor: 'var(--border-muted)' }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              {t('shareReadmeBadgeLabel')}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyBadge()}
              className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer hover:underline"
              style={{ color: 'var(--accent-blue)' }}
            >
              {copiedBadge ? (
                <Check className="w-3.5 h-3.5" style={{ color: 'var(--accent-green)' }} />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedBadge ? t('shareBadgeCopied') : t('shareCopyBadge')}</span>
            </button>
          </div>
          <code
            className="block p-2.5 rounded-lg border text-[11px] mono break-all select-all"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-muted)',
              color: 'var(--text-secondary)',
            }}
          >
            {badgeMarkdown}
          </code>
        </div>
      </div>
    </dialog>
  );
}
