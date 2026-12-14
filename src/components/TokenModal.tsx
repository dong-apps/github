import { useEffect, useId, useRef, useState } from 'react';
import { ExternalLink, KeyRound, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { clearInspectionCache, getStoredToken, setStoredToken } from '../lib/githubApi';
import { getStoredAiConfig, setStoredAiConfig } from '../lib/aiSearch';
import type { AiProviderType } from '../types/github';

export type SettingsModalTab = 'github' | 'ai';

interface TokenModalProps {
  open: boolean;
  initialTab?: SettingsModalTab;
  onClose: () => void;
  onTokenChanged: (hasToken: boolean) => void;
  onAiConfigChanged?: (hasAiKey: boolean) => void;
}

export function TokenModal({
  open,
  initialTab = 'github',
  onClose,
  onTokenChanged,
  onAiConfigChanged,
}: TokenModalProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const inputId = useId();
  const aiKeyId = useId();

  const [tab, setTab] = useState<SettingsModalTab>(initialTab);
  const [tokenValue, setTokenValue] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [aiProvider, setAiProvider] = useState<AiProviderType>('none');
  const [aiKey, setAiKey] = useState('');
  const [aiModel, setAiModel] = useState('');
  const [aiBaseUrl, setAiBaseUrl] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setTab(initialTab);
      setTokenValue(getStoredToken());
      const aiCfg = getStoredAiConfig();
      setAiProvider(aiCfg.provider);
      setAiKey(aiCfg.apiKey);
      setAiModel(aiCfg.model ?? '');
      setAiBaseUrl(aiCfg.baseUrl ?? '');
      setSavedNotice(null);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, initialTab]);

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

  const handleSaveToken = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = tokenValue.trim();
    setStoredToken(trimmed);
    clearInspectionCache();
    onTokenChanged(Boolean(trimmed));
    setSavedNotice(t('tokenModalSaved'));
    setTimeout(() => {
      dialogRef.current?.close();
    }, 350);
  };

  const handleClearToken = () => {
    setTokenValue('');
    setStoredToken('');
    clearInspectionCache();
    onTokenChanged(false);
    dialogRef.current?.close();
  };

  const handleSaveAi = (e: React.FormEvent) => {
    e.preventDefault();
    setStoredAiConfig({
      provider: aiProvider,
      apiKey: aiKey,
      model: aiModel,
      baseUrl: aiBaseUrl,
    });
    onAiConfigChanged?.(aiProvider !== 'none' && aiKey.trim().length > 0);
    setSavedNotice(t('aiModalSaved'));
    setTimeout(() => {
      dialogRef.current?.close();
    }, 350);
  };

  const handleClearAi = () => {
    setAiProvider('none');
    setAiKey('');
    setAiModel('');
    setAiBaseUrl('');
    setStoredAiConfig({ provider: 'none', apiKey: '' });
    onAiConfigChanged?.(false);
    dialogRef.current?.close();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <span
              className="w-9 h-9 rounded-lg flex items-center justify-center"
              style={{
                backgroundColor: tab === 'ai' ? 'var(--accent-purple-bg)' : 'var(--accent-blue-bg)',
                color: tab === 'ai' ? 'var(--accent-purple)' : 'var(--accent-blue)',
              }}
            >
              {tab === 'ai' ? <Sparkles className="w-4.5 h-4.5" /> : <KeyRound className="w-4.5 h-4.5" />}
            </span>
            <h1 id={titleId} className="text-lg font-semibold">
              {tab === 'ai' ? t('settingsTabAi') : t('tokenModalTitle')}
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

        {/* Settings Tab Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-xl surface-subtle mb-4">
          <button
            type="button"
            onClick={() => {
              setTab('github');
              setSavedNotice(null);
            }}
            className="flex-1 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: tab === 'github' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'github' ? 'var(--text-primary)' : 'var(--text-secondary)',
            }}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{t('settingsTabGithub')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('ai');
              setSavedNotice(null);
            }}
            className="flex-1 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: tab === 'ai' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'ai' ? 'var(--text-primary)' : 'var(--text-secondary)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('settingsTabAi')}</span>
          </button>
        </div>

        {tab === 'github' ? (
          <>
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

            <form onSubmit={handleSaveToken} className="space-y-4">
              <div>
                <label htmlFor={inputId} className="block text-xs font-medium mb-1.5">
                  {t('tokenModalInputLabel')}
                </label>
                <input
                  id={inputId}
                  type="password"
                  autoFocus
                  value={tokenValue}
                  onChange={(e) => setTokenValue(e.target.value)}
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
                  {savedNotice}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-muted)' }}>
                {getStoredToken() ? (
                  <button
                    type="button"
                    onClick={handleClearToken}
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
          </>
        ) : (
          <>
            <p className="text-sm leading-relaxed mb-4" style={{ color: 'var(--text-secondary)' }}>
              {t('aiModalDesc')}
            </p>

            <form onSubmit={handleSaveAi} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium mb-1">
                  {t('aiModalProviderLabel')}
                </label>
                <select
                  value={aiProvider}
                  onChange={(e) => setAiProvider(e.target.value as AiProviderType)}
                  className="w-full px-3 py-2 text-sm rounded-lg border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="none">{t('aiModalProviderNone')}</option>
                  <option value="gemini">{t('aiModalProviderGemini')}</option>
                  <option value="openai">{t('aiModalProviderOpenAi')}</option>
                </select>
              </div>

              {aiProvider !== 'none' && (
                <>
                  <div>
                    <label htmlFor={aiKeyId} className="block text-xs font-medium mb-1">
                      {t('aiModalKeyLabel')}
                    </label>
                    <input
                      id={aiKeyId}
                      type="password"
                      value={aiKey}
                      onChange={(e) => setAiKey(e.target.value)}
                      placeholder={aiProvider === 'gemini' ? 'AIza...' : 'sk-...'}
                      className="w-full px-3 py-2 text-sm rounded-lg border mono outline-none focus:ring-2"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-default)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    {aiProvider === 'gemini' && (
                      <a
                        href="https://aistudio.google.com/apikey"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs mt-1.5 hover:underline"
                        style={{ color: 'var(--accent-blue)' }}
                      >
                        <span>{t('aiModalGetGeminiKey')}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        {t('aiModalModelLabel')}
                      </label>
                      <input
                        type="text"
                        value={aiModel}
                        onChange={(e) => setAiModel(e.target.value)}
                        placeholder={aiProvider === 'gemini' ? 'gemini-3.6-flash' : 'gpt-4o-mini'}
                        className="w-full px-3 py-2 text-xs rounded-lg border mono outline-none"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-default)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </div>
                    {aiProvider === 'openai' && (
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          {t('aiModalBaseUrlLabel')}
                        </label>
                        <input
                          type="url"
                          value={aiBaseUrl}
                          onChange={(e) => setAiBaseUrl(e.target.value)}
                          placeholder="https://api.openai.com/v1"
                          className="w-full px-3 py-2 text-xs rounded-lg border mono outline-none"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-default)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </div>
                    )}
                  </div>
                </>
              )}

              {savedNotice && (
                <p className="text-xs font-medium" style={{ color: 'var(--accent-green)' }}>
                  {savedNotice}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-muted)' }}>
                {getStoredAiConfig().apiKey ? (
                  <button
                    type="button"
                    onClick={handleClearAi}
                    className="px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-red-bg)',
                      color: 'var(--accent-red)',
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('aiModalClear')}</span>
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
                    style={{ backgroundColor: 'var(--accent-purple)' }}
                  >
                    {t('aiModalSave')}
                  </button>
                </div>
              </div>
            </form>
          </>
        )}
      </div>
    </dialog>
  );
}
