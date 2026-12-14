import { describe, expect, it } from 'vitest';
import { matchReleaseAssets } from '../src/lib/releaseMatcher';
import type { GitHubReleaseAsset } from '../src/types/github';

function asset(id: number, name: string, download_count = 100): GitHubReleaseAsset {
  return {
    id,
    name,
    size: 15_000_000,
    download_count,
    browser_download_url: `https://example.com/${name}`,
    content_type: 'application/octet-stream',
    updated_at: '2026-12-01T00:00:00Z',
  };
}

describe('matchReleaseAssets', () => {
  const assets: GitHubReleaseAsset[] = [
    asset(1, 'app-1.0.0-win-x64.msi', 500),
    asset(2, 'app-1.0.0-win-x64.zip', 200),
    asset(3, 'app-1.0.0-macos-arm64.dmg', 800),
    asset(4, 'app-1.0.0-macos-x64.dmg', 300),
    asset(5, 'app-1.0.0-linux-x86_64.AppImage', 400),
    asset(6, 'SHA256SUMS.txt', 50),
  ];

  it('picks MSI installer over ZIP for Windows x64', () => {
    const result = matchReleaseAssets(assets, { os: 'windows', arch: 'x64' });
    expect(result.recommended?.asset.name).toBe('app-1.0.0-win-x64.msi');
    expect(result.sameOsAssets.map((a) => a.asset.name)).toContain('app-1.0.0-win-x64.zip');
    expect(result.checksumAssets.map((a) => a.asset.name)).toEqual(['SHA256SUMS.txt']);
  });

  it('picks Apple Silicon DMG for macOS arm64', () => {
    const result = matchReleaseAssets(assets, { os: 'macos', arch: 'arm64' });
    expect(result.recommended?.asset.name).toBe('app-1.0.0-macos-arm64.dmg');
  });

  it('picks AppImage for Linux x64', () => {
    const result = matchReleaseAssets(assets, { os: 'linux', arch: 'x64' });
    expect(result.recommended?.asset.name).toBe('app-1.0.0-linux-x86_64.AppImage');
  });
});
