import { useEffect, useId, useRef, useState } from 'react';
import {
  Bookmark,
  Download,
  EyeOff,
  FolderPlus,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type { DiscoverFilters, RepoCollection, SavedSearchView } from '../types/github';
import {
  clearDismissedRepos,
  createCollection,
  deleteCollection,
  deleteSavedSearch,
  exportCollectionsJson,
  importCollectionsJson,
  restoreDismissedRepo,
  saveSearchView,
} from '../lib/discoverStorage';
import { triggerBlobDownload } from '../lib/filePackager';

interface CollectionsModalProps {
  open: boolean;
  onClose: () => void;
  currentFilters: DiscoverFilters;
  savedSearches: SavedSearchView[];
  collections: RepoCollection[];
  dismissed: string[];
  onSavedSearchesChange: (next: SavedSearchView[]) => void;
  onCollectionsChange: (next: RepoCollection[]) => void;
  onDismissedChange: (next: string[]) => void;
  onApplySavedSearch: (filters: DiscoverFilters) => void;
  onInspectRepo: (fullName: string) => void;
}

export function CollectionsModal({
  open,
  onClose,
  currentFilters,
  savedSearches,
  collections,
  dismissed,
  onSavedSearchesChange,
  onCollectionsChange,
  onDismissedChange,
  onApplySavedSearch,
  onInspectRepo,
}: CollectionsModalProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [tab, setTab] = useState<'saved' | 'collections' | 'hidden'>('saved');
  const [searchName, setSearchName] = useState('');
  const [colName, setColName] = useState('');
  const [importMsg, setImportMsg] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setImportMsg(null);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onCloseEvt = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', onCloseEvt);
    if ('closedBy' in HTMLDialogElement.prototype) {
      return () => dialog.removeEventListener('close', onCloseEvt);
    }
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => { pressedOutside = isOutside(e); };
    const onUp = (e: PointerEvent) => { if (pressedOutside && isOutside(e)) dialog.close(); };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('close', onCloseEvt);
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, [onClose]);

  const handleExport = () => {
    const json = exportCollectionsJson();
    triggerBlobDownload(new Blob([json], { type: 'application/json' }), 'repopulse-library.json');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = importCollectionsJson(text);
      onCollectionsChange(res.collections);
      onSavedSearchesChange(res.savedSearches);
      setImportMsg(t('collectionImportDone'));
    } catch {
      setImportMsg(t('collectionImportError'));
    } finally {
      e.target.value = '';
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      style={{ maxWidth: 'min(640px, calc(100vw - 2rem))' }}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h1 id={titleId} className="text-lg font-bold">
            {t('libraryBtn')}
          </h1>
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

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl surface-subtle text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('saved')}
            className="py-1.5 px-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: tab === 'saved' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'saved' ? 'var(--text-primary)' : 'var(--text-secondary)',
            }}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{t('libraryTabSaved')} ({savedSearches.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('collections')}
            className="py-1.5 px-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: tab === 'collections' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'collections' ? 'var(--text-primary)' : 'var(--text-secondary)',
            }}
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>{t('libraryTabCollections')} ({collections.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('hidden')}
            className="py-1.5 px-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: tab === 'hidden' ? 'var(--bg-surface)' : 'transparent',
              color: tab === 'hidden' ? 'var(--text-primary)' : 'var(--text-secondary)',
            }}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>{t('libraryTabHidden')} ({dismissed.length})</span>
          </button>
        </div>

        {/* #26 Saved Searches */}
        {tab === 'saved' && (
          <div className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!searchName.trim()) return;
                onSavedSearchesChange(saveSearchView(searchName, currentFilters));
                setSearchName('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
                placeholder={t('saveSearchPlaceholder')}
                className="flex-1 px-3 py-2 rounded-lg border text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: 'var(--accent-blue)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('saveSearchBtn')}</span>
              </button>
            </form>

            {savedSearches.length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                {t('saveSearchEmpty')}
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {savedSearches.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-muted)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onApplySavedSearch(item.filters);
                        dialogRef.current?.close();
                      }}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="text-xs font-semibold truncate" style={{ color: 'var(--accent-blue)' }}>
                        {item.name}
                      </div>
                      <div className="text-[11px] mono truncate" style={{ color: 'var(--text-muted)' }}>
                        {[item.filters.keyword, item.filters.language, item.filters.stars].filter(Boolean).join(' · ') || 'Custom'}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSavedSearchesChange(deleteSavedSearch(item.id))}
                      className="p-1.5 rounded-lg cursor-pointer"
                      style={{ color: 'var(--accent-red)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* #27 Collections */}
        {tab === 'collections' && (
          <div className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!colName.trim()) return;
                onCollectionsChange(createCollection(colName));
                setColName('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={colName}
                onChange={(e) => setColName(e.target.value)}
                placeholder={t('collectionNewPlaceholder')}
                className="flex-1 px-3 py-2 rounded-lg border text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: 'var(--accent-green)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('collectionCreateBtn')}</span>
              </button>
            </form>

            {collections.length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                {t('collectionEmpty')}
              </p>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {collections.map((col) => (
                  <div
                    key={col.id}
                    className="rounded-xl p-3 border space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-muted)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">
                        📁 {col.name} ({col.repos.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => onCollectionsChange(deleteCollection(col.id))}
                        className="p-1 rounded cursor-pointer"
                        style={{ color: 'var(--accent-red)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {col.repos.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {col.repos.map((r) => (
                          <button
                            key={r.fullName}
                            type="button"
                            onClick={() => {
                              dialogRef.current?.close();
                              onInspectRepo(r.fullName);
                            }}
                            className="px-2 py-1 rounded-lg border text-[11px] mono cursor-pointer hover:underline"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-default)',
                              color: 'var(--accent-blue)',
                            }}
                          >
                            {r.fullName}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* JSON Backup Export / Import */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-muted)' }}>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExport}
                  className="px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  style={{ borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('collectionExportBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  style={{ borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t('collectionImportBtn')}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={(e) => void handleImportFile(e)}
                  className="hidden"
                />
              </div>
              {importMsg && (
                <span className="text-xs font-medium" style={{ color: 'var(--accent-green)' }}>
                  {importMsg}
                </span>
              )}
            </div>
          </div>
        )}

        {/* #15 Hidden / Dismissed Repos */}
        {tab === 'hidden' && (
          <div className="space-y-3">
            {dismissed.length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                {t('hiddenEmpty')}
              </p>
            ) : (
              <>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onDismissedChange(clearDismissedRepos())}
                    className="text-xs underline cursor-pointer"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t('hiddenClearAllBtn')}
                  </button>
                </div>
                <div className="space-y-1.5 max-h-64 overflow-y-auto">
                  {dismissed.map((fullName) => (
                    <div
                      key={fullName}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-muted)',
                      }}
                    >
                      <span className="mono truncate">{fullName}</span>
                      <button
                        type="button"
                        onClick={() => onDismissedChange(restoreDismissedRepo(fullName))}
                        className="inline-flex items-center gap-1 font-medium cursor-pointer"
                        style={{ color: 'var(--accent-blue)' }}
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{t('hiddenRestoreBtn')}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
