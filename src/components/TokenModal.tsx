import { useEffect, useId, useRef, useState } from 'react';
import { ExternalLink, KeyRound, ShieldCheck, Trash2, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { clearInspectionCache, getStoredToken, setStoredToken } from '../lib/githubApi';

interface TokenModalProps {
  open: boolean;
  onClose: () => void;
  onTokenChanged: (hasToken: boolean) => void;
}

export function TokenModal({ open, onClose, onTokenChanged }: TokenModalProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const inputId = useId();
  const [value, setValue] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  // Sync open prop with native showModal() / close()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setValue(getStoredToken());
      setSavedNotice(false);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without native dialog closedby="any"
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
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [onClose]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    setStoredToken(trimmed);
    clearInspectionCache();
    onTokenChanged(Boolean(trimmed));
    setSavedNotice(true);
    setTimeout(() => {
      dialogRef.current?.close();
    }, 350);
  };

  const handleClear = () => {
    setValue('');
    setStoredToken('');
    clearInspectionCache();
    onTokenChanged(false);
    dialogRef.current?.close();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex items-center gap-2.5">
            <span
              className="w-9 h-9 rounded-lg flex items-center justify-center"
              style={{
                backgroundColor: 'var(--accent-blue-bg)',
                color: 'var(--accent-blue)',
              }}
            >
              <KeyRound className="w-4.5 h-4.5" />
            </span>
            <h1 id={titleId} className="text-lg font-semibold">
              {t('tokenModalTitle')}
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

        <p className="text-sm leading-relaxed mb-3" style={{ color: 'var(--text-secondary)' }}>
          {t('tokenModalDesc')}
        </p>

        <div
          className="flex items-start gap-2 p-3 rounded-lg text-xs mb-4 border"
          style={{
            backgroundColor: 'var(--accent-green-bg)',
            borderColor: 'color-mix(in srgb, var(--accent-green) 35%, transparent)',
            color: 'var(--accent-green)',
          }}
        >
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{t('tokenModalPrivacy')}</span>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor={inputId} className="block text-xs font-medium mb-1.5">
              {t('tokenModalInputLabel')}
            </label>
            <input
              id={inputId}
              type="password"
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={t('tokenModalPlaceholder')}
              className="w-full px-3 py-2 text-sm rounded-lg border mono outline-none focus:ring-2"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-default)',
                color: 'var(--text-primary)',
              }}
            />
            <a
              href="https://github.com/settings/tokens/new?description=RepoPulse+Read-Only&scopes=public_repo"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs mt-2 hover:underline"
              style={{ color: 'var(--accent-blue)' }}
            >
              <span>{t('tokenModalCreateLink')}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {savedNotice && (
            <p className="text-xs font-medium" style={{ color: 'var(--accent-green)' }}>
              {t('tokenModalSaved')}
            </p>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-muted)' }}>
            {getStoredToken() ? (
              <button
                type="button"
                onClick={handleClear}
                className="px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-red-bg)',
                  color: 'var(--accent-red)',
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('tokenModalClear')}</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border cursor-pointer"
                style={{
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-secondary)',
                }}
              >
                {t('tokenModalClose')}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer text-white"
                style={{ backgroundColor: 'var(--accent-blue)' }}
              >
                {t('tokenModalSave')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </dialog>
  );
}
