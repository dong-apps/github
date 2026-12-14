import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  Copy,
  Download,
  FileCode2,
  Folder,
  FolderArchive,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type { GitHubRepo, GitHubTreeItem } from '../types/github';
import { fetchRawFileBytes, fetchRepositoryTree } from '../lib/githubApi';
import {
  buildAiContextBundle,
  createZipBlob,
  isLikelyBinaryPath,
  MAX_AI_BYTES,
  MAX_AI_FILES,
  MAX_ZIP_BYTES,
  MAX_ZIP_FILES,
  triggerBlobDownload,
} from '../lib/filePackager';
import { formatBytes } from '../lib/formatters';

interface FileExplorerCardProps {
  repo: GitHubRepo;
}

interface DirEntry {
  name: string;
  fullPath: string;
  type: 'dir' | 'file';
  size: number;
  fileCount: number;
}

export function FileExplorerCard({ repo }: FileExplorerCardProps) {
  const { t } = useI18n();
  const [status, setStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  const [blobs, setBlobs] = useState<GitHubTreeItem[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [currentDir, setCurrentDir] = useState('');
  const [filterText, setFilterText] = useState('');
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(() => new Set());
  const [working, setWorking] = useState<{ done: number; total: number } | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setStatus('idle');
    setBlobs([]);
    setTruncated(false);
    setCurrentDir('');
    setFilterText('');
    setSelectedPaths(new Set());
    setWorking(null);
    setFeedback(null);
  }, [repo.full_name]);

  const handleLoadTree = async () => {
    setStatus('loading');
    setFeedback(null);
    try {
      const res = await fetchRepositoryTree(repo.owner.login, repo.name, repo.default_branch);
      setBlobs(res.tree.filter((item) => item.type === 'blob'));
      setTruncated(Boolean(res.truncated));
      setStatus('loaded');
    } catch {
      setStatus('error');
    }
  };

  const blobMap = useMemo(() => {
    const map = new Map<string, GitHubTreeItem>();
    for (const b of blobs) map.set(b.path, b);
    return map;
  }, [blobs]);

  // Compute visible entries (either flat search results or current directory children)
  const entries = useMemo<DirEntry[]>(() => {
    const q = filterText.trim().toLowerCase();
    if (q) {
      return blobs
        .filter((b) => b.path.toLowerCase().includes(q))
        .slice(0, 80)
        .map((b) => ({
          name: b.path,
          fullPath: b.path,
          type: 'file' as const,
          size: b.size ?? 0,
          fileCount: 1,
        }));
    }

    const prefix = currentDir ? `${currentDir}/` : '';
    const dirs = new Map<string, { size: number; count: number }>();
    const files: DirEntry[] = [];

    for (const b of blobs) {
      if (prefix && !b.path.startsWith(prefix)) continue;
      const rest = prefix ? b.path.slice(prefix.length) : b.path;
      const slashIdx = rest.indexOf('/');
      if (slashIdx === -1) {
        files.push({
          name: rest,
          fullPath: b.path,
          type: 'file',
          size: b.size ?? 0,
          fileCount: 1,
        });
      } else {
        const dirName = rest.slice(0, slashIdx);
        const existing = dirs.get(dirName) ?? { size: 0, count: 0 };
        existing.size += b.size ?? 0;
        existing.count += 1;
        dirs.set(dirName, existing);
      }
    }

    const dirEntries: DirEntry[] = Array.from(dirs.entries())
      .map(([name, info]) => ({
        name,
        fullPath: prefix ? `${prefix}${name}` : name,
        type: 'dir' as const,
        size: info.size,
        fileCount: info.count,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    files.sort((a, b) => a.name.localeCompare(b.name));
    return [...dirEntries, ...files];
  }, [blobs, currentDir, filterText]);

  const filesUnderDir = (dirPath: string): GitHubTreeItem[] => {
    const prefix = `${dirPath}/`;
    return blobs.filter((b) => b.path.startsWith(prefix));
  };

  const toggleFile = (path: string) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
    setFeedback(null);
  };

  const toggleDir = (dirPath: string) => {
    const children = filesUnderDir(dirPath);
    if (children.length === 0) return;
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      const allSelected = children.every((c) => next.has(c.path));
      for (const child of children) {
        if (allSelected) next.delete(child.path);
        else next.add(child.path);
      }
      return next;
    });
    setFeedback(null);
  };

  const selectedList = useMemo(() => {
    const items: GitHubTreeItem[] = [];
    let totalSize = 0;
    for (const p of selectedPaths) {
      const item = blobMap.get(p);
      if (item) {
        items.push(item);
        totalSize += item.size ?? 0;
      }
    }
    return { items, totalSize };
  }, [selectedPaths, blobMap]);

  const downloadItemsAsZip = async (
    items: GitHubTreeItem[],
    zipFilename: string,
    stripPrefix = '',
  ) => {
    const totalBytes = items.reduce((acc, it) => acc + (it.size ?? 0), 0);
    if (items.length > MAX_ZIP_FILES || totalBytes > MAX_ZIP_BYTES) {
      setFeedback({
        kind: 'err',
        text: t('filesLimitZipError', {
          maxFiles: MAX_ZIP_FILES,
          maxSize: formatBytes(MAX_ZIP_BYTES),
        }),
      });
      return;
    }

    setFeedback(null);
    setWorking({ done: 0, total: items.length });
    try {
      const downloaded: Array<{ path: string; bytes: Uint8Array }> = [];
      let completed = 0;
      // Fetch with bounded concurrency (5 at a time)
      const queue = [...items];
      const workers = Array.from({ length: Math.min(5, queue.length) }, async () => {
        while (queue.length > 0) {
          const next = queue.shift();
          if (!next) break;
          const bytes = await fetchRawFileBytes(
            repo.owner.login,
            repo.name,
            repo.default_branch,
            next.path,
          );
          downloaded.push({ path: next.path, bytes });
          completed += 1;
          setWorking({ done: completed, total: items.length });
        }
      });
      await Promise.all(workers);

      const blob = createZipBlob(downloaded, stripPrefix);
      triggerBlobDownload(blob, zipFilename);
      setFeedback({
        kind: 'ok',
        text: t('filesZipDone', { count: downloaded.length, name: zipFilename }),
      });
    } catch {
      setFeedback({ kind: 'err', text: t('filesFetchFailed') });
    } finally {
      setWorking(null);
    }
  };

  const handleCopyForAi = async () => {
    const textItems = selectedList.items.filter((it) => !isLikelyBinaryPath(it.path));
    if (textItems.length === 0) {
      setFeedback({ kind: 'err', text: t('filesNoTextFilesError') });
      return;
    }

    const textBytes = textItems.reduce((acc, it) => acc + (it.size ?? 0), 0);
    if (textItems.length > MAX_AI_FILES || textBytes > MAX_AI_BYTES) {
      setFeedback({
        kind: 'err',
        text: t('filesLimitAiError', {
          maxFiles: MAX_AI_FILES,
          maxSize: formatBytes(MAX_AI_BYTES),
        }),
      });
      return;
    }

    setFeedback(null);
    setWorking({ done: 0, total: textItems.length });
    try {
      const decoder = new TextDecoder('utf-8');
      const packed: Array<{ path: string; content: string }> = [];
      let completed = 0;
      const queue = [...textItems];

      const workers = Array.from({ length: Math.min(5, queue.length) }, async () => {
        while (queue.length > 0) {
          const next = queue.shift();
          if (!next) break;
          const bytes = await fetchRawFileBytes(
            repo.owner.login,
            repo.name,
            repo.default_branch,
            next.path,
          );
          packed.push({ path: next.path, content: decoder.decode(bytes) });
          completed += 1;
          setWorking({ done: completed, total: textItems.length });
        }
      });
      await Promise.all(workers);

      packed.sort((a, b) => a.path.localeCompare(b.path));
      const { text, estimatedTokens } = buildAiContextBundle(
        repo.full_name,
        repo.default_branch,
        packed,
      );
      await navigator.clipboard.writeText(text);
      setFeedback({
        kind: 'ok',
        text: t('filesAiCopied', {
          count: packed.length,
          tokens: estimatedTokens.toLocaleString(),
        }),
      });
    } catch {
      setFeedback({ kind: 'err', text: t('filesFetchFailed') });
    } finally {
      setWorking(null);
    }
  };

  const breadcrumbs = currentDir ? currentDir.split('/') : [];

  return (
    <section className="surface-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <FolderArchive className="w-5 h-5" style={{ color: 'var(--accent-blue)' }} />
            <h2 className="text-base sm:text-lg font-semibold">{t('filesTitle')}</h2>
          </div>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t('filesSubtitle')}
          </p>
        </div>

        {status === 'idle' && (
          <button
            type="button"
            onClick={() => void handleLoadTree()}
            className="px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer shrink-0 transition-colors hover:opacity-90"
            style={{
              backgroundColor: 'var(--accent-blue-bg)',
              borderColor: 'color-mix(in srgb, var(--accent-blue) 40%, transparent)',
              color: 'var(--accent-blue)',
            }}
          >
            {t('filesLoadBtn')}
          </button>
        )}
      </div>

      {status === 'loading' && (
        <div className="mt-4 flex items-center gap-2 text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
          <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--accent-blue)' }} />
          <span>{t('filesLoading')}</span>
        </div>
      )}

      {status === 'error' && (
        <div className="mt-4 flex items-center justify-between gap-3 text-xs sm:text-sm" style={{ color: 'var(--accent-red)' }}>
          <span>{t('filesError')}</span>
          <button
            type="button"
            onClick={() => void handleLoadTree()}
            className="underline cursor-pointer"
          >
            {t('inspectRefresh')}
          </button>
        </div>
      )}

      {status === 'loaded' && (
        <div className="mt-4 space-y-3">
          {truncated && (
            <p
              className="text-xs px-3 py-2 rounded-lg"
              style={{
                backgroundColor: 'var(--accent-amber-bg)',
                color: 'var(--accent-amber)',
              }}
            >
              {t('filesTruncatedNotice')}
            </p>
          )}

          {/* Toolbar: Breadcrumbs + Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <nav className="flex items-center flex-wrap gap-1 text-xs mono">
              <button
                type="button"
                onClick={() => {
                  setCurrentDir('');
                  setFilterText('');
                }}
                className="px-2 py-1 rounded-md cursor-pointer hover:underline font-semibold"
                style={{
                  backgroundColor: currentDir === '' ? 'var(--bg-subtle)' : 'transparent',
                  color: 'var(--accent-blue)',
                }}
              >
                {t('filesRootLabel')}
              </button>
              {breadcrumbs.map((seg, idx) => {
                const pathSoFar = breadcrumbs.slice(0, idx + 1).join('/');
                return (
                  <span key={pathSoFar} className="inline-flex items-center gap-1">
                    <ChevronRight className="w-3 h-3" style={{ color: 'var(--text-muted)' }} />
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentDir(pathSoFar);
                        setFilterText('');
                      }}
                      className="px-1.5 py-0.5 rounded cursor-pointer hover:underline"
                      style={{
                        color:
                          idx === breadcrumbs.length - 1
                            ? 'var(--text-primary)'
                            : 'var(--accent-blue)',
                      }}
                    >
                      {seg}
                    </button>
                  </span>
                );
              })}
            </nav>

            <div className="relative sm:w-64">
              <Search
                className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder={t('filesFilterPlaceholder')}
                className="w-full pl-8 pr-7 py-1.5 rounded-lg border text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              />
              {filterText && (
                <button
                  type="button"
                  onClick={() => setFilterText('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Selection Action Bar */}
          {selectedList.items.length > 0 && (
            <div
              className="rounded-xl p-3 border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-default)',
              }}
            >
              <div className="flex items-center gap-3 text-xs">
                <span className="font-semibold">
                  {t('filesSelectedSummary', {
                    count: selectedList.items.length,
                    size: formatBytes(selectedList.totalSize),
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPaths(new Set());
                    setFeedback(null);
                  }}
                  className="underline cursor-pointer"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {t('filesClearSelection')}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={Boolean(working)}
                  onClick={() =>
                    void downloadItemsAsZip(
                      selectedList.items,
                      `${repo.name}-selected.zip`,
                    )
                  }
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent-blue)' }}
                >
                  {working ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  <span>
                    {working
                      ? t('filesWorkingProgress', { done: working.done, total: working.total })
                      : t('filesDownloadZipBtn')}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(working)}
                  onClick={() => void handleCopyForAi()}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent-purple)' }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t('filesCopyForAiBtn')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Status Feedback Banner */}
          {feedback && (
            <div
              className="px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2 border"
              style={{
                backgroundColor:
                  feedback.kind === 'ok' ? 'var(--accent-green-bg)' : 'var(--accent-red-bg)',
                borderColor:
                  feedback.kind === 'ok'
                    ? 'color-mix(in srgb, var(--accent-green) 40%, transparent)'
                    : 'color-mix(in srgb, var(--accent-red) 40%, transparent)',
                color: feedback.kind === 'ok' ? 'var(--accent-green)' : 'var(--accent-red)',
              }}
            >
              {feedback.kind === 'ok' ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Directory & File Listing */}
          <div
            className="rounded-xl border overflow-hidden max-h-80 overflow-y-auto divide-y"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-muted)',
            }}
          >
            {entries.length === 0 ? (
              <div className="p-4 text-xs text-center" style={{ color: 'var(--text-muted)' }}>
                {t('filesEmptyDir')}
              </div>
            ) : (
              entries.map((entry) => {
                const dirFiles = entry.type === 'dir' ? filesUnderDir(entry.fullPath) : [];
                const checked =
                  entry.type === 'file'
                    ? selectedPaths.has(entry.fullPath)
                    : dirFiles.length > 0 && dirFiles.every((f) => selectedPaths.has(f.path));

                return (
                  <div
                    key={entry.fullPath}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs hover:opacity-95"
                    style={{ borderColor: 'var(--border-muted)' }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          entry.type === 'dir'
                            ? toggleDir(entry.fullPath)
                            : toggleFile(entry.fullPath)
                        }
                        className="w-3.5 h-3.5 rounded shrink-0 cursor-pointer"
                      />

                      {entry.type === 'dir' ? (
                        <button
                          type="button"
                          onClick={() => setCurrentDir(entry.fullPath)}
                          className="flex items-center gap-2 min-w-0 text-left cursor-pointer hover:underline font-medium"
                          style={{ color: 'var(--accent-blue)' }}
                        >
                          <Folder className="w-4 h-4 shrink-0" />
                          <span className="mono truncate">{entry.name}/</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleFile(entry.fullPath)}
                          className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                        >
                          <FileCode2
                            className="w-4 h-4 shrink-0"
                            style={{ color: 'var(--text-muted)' }}
                          />
                          <span className="mono truncate">{entry.name}</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0" style={{ color: 'var(--text-muted)' }}>
                      <span className="mono text-[11px]">{formatBytes(entry.size)}</span>
                      {entry.type === 'dir' && (
                        <button
                          type="button"
                          disabled={Boolean(working)}
                          title={t('filesFolderZipTitle')}
                          onClick={() =>
                            void downloadItemsAsZip(
                              dirFiles,
                              `${repo.name}-${entry.name}.zip`,
                              entry.fullPath,
                            )
                          }
                          className="p-1 rounded-md border cursor-pointer hover:opacity-85 disabled:opacity-40"
                          style={{
                            borderColor: 'var(--border-default)',
                            color: 'var(--accent-blue)',
                          }}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
}
