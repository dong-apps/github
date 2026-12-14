import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileArchive,
  Laptop,
  Package,
  Shield,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type {
  ClassifiedAsset,
  DetectedOS,
  GitHubRelease,
  GitHubRepo,
  UserPlatform,
} from '../types/github';
import { detectUserPlatform, matchReleaseAssets } from '../lib/releaseMatcher';
import { formatBytes, formatCompactNumber, formatRelativeDate } from '../lib/formatters';

interface DownloadCardProps {
  repo: GitHubRepo;
  release: GitHubRelease | null;
}

const OS_OPTIONS: Array<{ id: DetectedOS; label: string }> = [
  { id: 'windows', label: 'Windows' },
  { id: 'macos', label: 'macOS' },
  { id: 'linux', label: 'Linux' },
  { id: 'android', label: 'Android' },
];

function osDisplayName(os: DetectedOS): string {
  switch (os) {
    case 'windows':
      return 'Windows';
    case 'macos':
      return 'macOS';
    case 'linux':
      return 'Linux';
    case 'android':
      return 'Android';
    case 'ios':
      return 'iOS';
    default:
      return 'Desktop';
  }
}

function AssetRow({ item, locale }: { item: ClassifiedAsset; locale: string }) {
  const { t } = useI18n();
  return (
    <a
      href={item.asset.browser_download_url}
      className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border transition-colors hover:opacity-90"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        borderColor: 'var(--border-muted)',
      }}
    >
      <div className="min-w-0 flex items-center gap-2">
        <span
          className="px-1.5 py-0.5 text-[10px] font-semibold rounded mono shrink-0"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          {item.formatLabel}
        </span>
        <span className="text-xs sm:text-sm truncate mono">{item.asset.name}</span>
      </div>
      <div className="flex items-center gap-3 shrink-0 text-xs" style={{ color: 'var(--text-secondary)' }}>
        <span className="hidden sm:inline">{formatBytes(item.asset.size)}</span>
        <span className="hidden md:inline">
          {t('downloadCountLabel', { count: formatCompactNumber(item.asset.download_count, locale) })}
        </span>
        <Download className="w-3.5 h-3.5" style={{ color: 'var(--accent-blue)' }} />
      </div>
    </a>
  );
}

export function DownloadCard({ repo, release }: DownloadCardProps) {
  const { t, locale } = useI18n();
  const detected = useMemo(() => detectUserPlatform(), []);
  const [selectedOs, setSelectedOs] = useState<DetectedOS>(
    detected.os === 'unknown' || detected.os === 'ios' ? 'windows' : detected.os,
  );
  const [showAll, setShowAll] = useState(false);

  const effectivePlatform: UserPlatform = useMemo(
    () => ({
      os: selectedOs,
      arch: selectedOs === detected.os ? detected.arch : selectedOs === 'macos' ? 'arm64' : 'x64',
    }),
    [selectedOs, detected],
  );

  const matched = useMemo(
    () => (release ? matchReleaseAssets(release.assets, effectivePlatform) : null),
    [release, effectivePlatform],
  );

  const sourceZipUrl = `https://github.com/${repo.full_name}/archive/refs/heads/${encodeURIComponent(repo.default_branch)}.zip`;

  return (
    <section className="surface-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <Package className="w-5 h-5" style={{ color: 'var(--accent-green)' }} />
          <h2 className="text-base sm:text-lg font-semibold">{t('downloadCardTitle')}</h2>
          {release && (
            <span
              className="px-2 py-0.5 rounded-full text-xs font-medium mono"
              style={{
                backgroundColor: 'var(--accent-blue-bg)',
                color: 'var(--accent-blue)',
              }}
            >
              {release.tag_name}
            </span>
          )}
          {release?.prerelease && (
            <span
              className="px-2 py-0.5 rounded-full text-xs font-medium"
              style={{
                backgroundColor: 'var(--accent-amber-bg)',
                color: 'var(--accent-amber)',
              }}
            >
              {t('downloadPrereleaseBadge')}
            </span>
          )}
        </div>

        {/* Platform Switcher Pills */}
        {release && release.assets.length > 0 && (
          <div className="flex items-center gap-1 p-1 rounded-lg surface-subtle">
            {OS_OPTIONS.map((opt) => {
              const active = selectedOs === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedOs(opt.id)}
                  className="px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* No Release Fallback */}
      {!release ? (
        <div
          className="rounded-xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-muted)',
          }}
        >
          <div>
            <p className="font-medium text-sm mb-1">{t('downloadNoReleaseTitle')}</p>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t('downloadNoReleaseDesc')}
            </p>
          </div>
          <a
            href={sourceZipUrl}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shrink-0 border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)',
            }}
          >
            <FileArchive className="w-4 h-4" />
            <span>{t('downloadSourceZip')}</span>
          </a>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Meta row */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <span className="inline-flex items-center gap-1.5">
              <Laptop className="w-3.5 h-3.5" />
              {t('downloadDetectedPlatform', {
                os: osDisplayName(effectivePlatform.os),
                arch: effectivePlatform.arch.toUpperCase(),
              })}
            </span>
            <div className="flex items-center gap-3">
              <span>
                {t('downloadReleaseDate', {
                  date: formatRelativeDate(release.published_at, locale),
                })}
              </span>
              <a
                href={release.html_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium hover:underline"
                style={{ color: 'var(--accent-blue)' }}
              >
                <span>{t('downloadViewRelease')}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Primary Smart Recommended Download CTA */}
          {matched?.recommended ? (
            <div
              className="rounded-xl p-4 sm:p-5 border flex flex-col md:flex-row md:items-center justify-between gap-4"
              style={{
                backgroundColor: 'var(--accent-green-bg)',
                borderColor: 'color-mix(in srgb, var(--accent-green) 40%, transparent)',
              }}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-green)',
                      color: '#ffffff',
                    }}
                  >
                    {t('downloadRecommendedBadge')}
                  </span>
                  <span className="text-xs mono" style={{ color: 'var(--text-secondary)' }}>
                    {matched.recommended.formatLabel} · {formatBytes(matched.recommended.asset.size)} ·{' '}
                    {t('downloadCountLabel', {
                      count: formatCompactNumber(matched.recommended.asset.download_count, locale),
                    })}
                  </span>
                </div>
                <p className="text-sm sm:text-base font-semibold mono truncate">
                  {matched.recommended.asset.name}
                </p>
              </div>

              <a
                href={matched.recommended.asset.browser_download_url}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white shrink-0 shadow-sm transition-transform active:scale-[0.98]"
                style={{ backgroundColor: 'var(--accent-green)' }}
              >
                <Download className="w-4 h-4" />
                <span>{t('downloadPrimaryCta', { name: matched.recommended.formatLabel })}</span>
              </a>
            </div>
          ) : (
            <div
              className="rounded-xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-muted)',
              }}
            >
              <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                {release.assets.length === 0 ? t('downloadNoAssetsDesc') : t('downloadNoReleaseDesc')}
              </p>
              <a
                href={sourceZipUrl}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shrink-0 border"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  color: 'var(--text-primary)',
                }}
              >
                <FileArchive className="w-4 h-4" />
                <span>{t('downloadSourceZip')}</span>
              </a>
            </div>
          )}

          {/* Expandable all assets */}
          {release.assets.length > (matched?.recommended ? 1 : 0) && matched && (
            <div>
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer hover:underline"
                style={{ color: 'var(--accent-blue)' }}
              >
                {showAll ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                <span>
                  {showAll
                    ? t('downloadHideAssets')
                    : t('downloadAllAssets', { count: release.assets.length })}
                </span>
              </button>

              {showAll && (
                <div className="mt-3 space-y-4">
                  {matched.sameOsAssets.length > 0 && (
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>
                        {t('downloadMoreForOs')}
                      </h3>
                      {matched.sameOsAssets.map((item) => (
                        <AssetRow key={item.asset.id} item={item} locale={locale} />
                      ))}
                    </div>
                  )}

                  {matched.otherAssets.length > 0 && (
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>
                        {t('downloadOtherPlatforms')}
                      </h3>
                      {matched.otherAssets.map((item) => (
                        <AssetRow key={item.asset.id} item={item} locale={locale} />
                      ))}
                    </div>
                  )}

                  {matched.checksumAssets.length > 0 && (
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wide inline-flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                        <Shield className="w-3 h-3" />
                        {t('downloadChecksums')}
                      </h3>
                      {matched.checksumAssets.map((item) => (
                        <AssetRow key={item.asset.id} item={item} locale={locale} />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
