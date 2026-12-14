import type {
  ClassifiedAsset,
  DetectedArch,
  DetectedOS,
  GitHubReleaseAsset,
  ReleaseMatchResult,
  UserPlatform,
} from '../types/github';

const CHECKSUM_PATTERN =
  /\.(sha256|sha512|sha1|md5|sig|asc|minisig|pem|cert|sbom|spdx|blockmap|yml|yaml|json|txt)$/i;
const CHECKSUM_NAME_PATTERN = /(checksum|sha256sum|sha512sum|shasums|md5sum)/i;

export function detectUserPlatform(): UserPlatform {
  if (typeof navigator === 'undefined') {
    return { os: 'unknown', arch: 'unknown' };
  }

  const ua = navigator.userAgent.toLowerCase();
  const navWithUAData = navigator as Navigator & {
    userAgentData?: { platform?: string; architecture?: string };
  };
  const platformHint = (
    navWithUAData.userAgentData?.platform ||
    navigator.platform ||
    ''
  ).toLowerCase();

  let os: DetectedOS = 'unknown';
  if (/android/.test(ua)) {
    os = 'android';
  } else if (/iphone|ipad|ipod/.test(ua)) {
    os = 'ios';
  } else if (/win/.test(platformHint) || /windows/.test(ua)) {
    os = 'windows';
  } else if (/mac/.test(platformHint) || /mac os x|macintosh/.test(ua)) {
    os = 'macos';
  } else if (/linux|x11/.test(platformHint) || /linux/.test(ua)) {
    os = 'linux';
  }

  let arch: DetectedArch = 'unknown';
  const archHint = (navWithUAData.userAgentData?.architecture || '').toLowerCase();
  if (/arm|aarch64/.test(archHint) || /arm64|aarch64/.test(ua)) {
    arch = 'arm64';
  } else if (/x86|amd64|x64|win64|wow64|x86_64/.test(archHint + ' ' + ua)) {
    arch = 'x64';
  } else if (os === 'macos') {
    // Most modern macOS devices default to arm64/universal if arch is hidden by UA freeze
    arch = 'arm64';
  } else if (os === 'windows' || os === 'linux') {
    arch = 'x64';
  }

  return { os, arch };
}

function detectAssetOS(lowerName: string): ClassifiedAsset['os'] {
  if (/\.(exe|msi|msix|appx)$/i.test(lowerName) || /(win32|win64|windows|mingw|msvc|-win[-_.])/.test(lowerName)) {
    return 'windows';
  }
  if (/\.(dmg|pkg)$/i.test(lowerName) || /(darwin|macos|mac-os|osx|apple-darwin|-mac[-_.])/.test(lowerName)) {
    return 'macos';
  }
  if (/\.(appimage|deb|rpm|flatpak|snap)$/i.test(lowerName) || /(linux|ubuntu|debian|fedora|alpine|musl|gnu)/.test(lowerName)) {
    return 'linux';
  }
  if (/\.(apk|aab)$/i.test(lowerName) || /android/.test(lowerName)) {
    return 'android';
  }
  if (/\.ipa$/i.test(lowerName) || /ios/.test(lowerName)) {
    return 'ios';
  }
  if (/\.(jar|vsix|xpi|crx|whl|pyz)$/i.test(lowerName)) {
    return 'universal';
  }
  return 'other';
}

function detectAssetArch(lowerName: string): ClassifiedAsset['arch'] {
  if (/universal/.test(lowerName)) return 'universal';
  if (/(arm64|aarch64|apple-silicon|m1|m2|m3|arm-64)/.test(lowerName)) return 'arm64';
  if (/(x86_64|amd64|x64|win64|intel)/.test(lowerName)) return 'x64';
  if (/(i386|i686|x86[^_]|386|win32|ia32)/.test(lowerName)) return 'x86';
  return 'universal';
}

function detectFormatLabel(lowerName: string): string {
  if (lowerName.endsWith('.tar.gz') || lowerName.endsWith('.tgz')) return 'TAR.GZ';
  if (lowerName.endsWith('.tar.xz')) return 'TAR.XZ';
  if (lowerName.endsWith('.appimage')) return 'AppImage';
  const match = lowerName.match(/\.([a-z0-9]+)$/);
  return match ? match[1].toUpperCase() : 'FILE';
}

function scoreAssetForPlatform(
  lowerName: string,
  os: ClassifiedAsset['os'],
  arch: ClassifiedAsset['arch'],
  user: UserPlatform,
): number {
  let score = 0;

  if (os === user.os) {
    score += 100;
  } else if (os === 'universal') {
    score += 50;
  } else {
    return 0;
  }

  // Architecture matching
  if (arch === user.arch) {
    score += 35;
  } else if (arch === 'universal') {
    score += 22;
  } else if (user.os === 'macos' && user.arch === 'arm64' && arch === 'x64') {
    // Rosetta fallback still works on Apple Silicon
    score += 10;
  } else {
    score -= 25;
  }

  // Installer ergonomics bonus
  if (user.os === 'windows') {
    if (lowerName.endsWith('.msi') || lowerName.endsWith('.exe')) score += 25;
    if (/setup|installer/.test(lowerName)) score += 10;
    if (lowerName.endsWith('.zip')) score += 12;
  } else if (user.os === 'macos') {
    if (lowerName.endsWith('.dmg')) score += 28;
    if (lowerName.endsWith('.pkg')) score += 22;
    if (lowerName.endsWith('.zip') || lowerName.endsWith('.tar.gz')) score += 10;
  } else if (user.os === 'linux') {
    if (lowerName.endsWith('.appimage')) score += 28;
    if (lowerName.endsWith('.deb')) score += 24;
    if (lowerName.endsWith('.rpm')) score += 18;
    if (lowerName.endsWith('.tar.gz') || lowerName.endsWith('.tar.xz')) score += 12;
  } else if (user.os === 'android') {
    if (lowerName.endsWith('.apk')) score += 30;
  }

  // Demote debug / symbols / source / portable-only oddities slightly
  if (/(debug|symbols|dsym|pdb|source|src)/.test(lowerName)) {
    score -= 40;
  }

  return score;
}

export function matchReleaseAssets(
  assets: GitHubReleaseAsset[],
  userPlatform: UserPlatform,
): ReleaseMatchResult {
  const classified: ClassifiedAsset[] = assets.map((asset) => {
    const lowerName = asset.name.toLowerCase();
    const isChecksum =
      CHECKSUM_PATTERN.test(lowerName) || CHECKSUM_NAME_PATTERN.test(lowerName);
    const os = detectAssetOS(lowerName);
    const arch = detectAssetArch(lowerName);
    const formatLabel = detectFormatLabel(lowerName);
    const score = isChecksum
      ? -100
      : scoreAssetForPlatform(lowerName, os, arch, userPlatform);

    return { asset, os, arch, formatLabel, isChecksum, score };
  });

  const checksumAssets = classified.filter((c) => c.isChecksum);
  const downloadable = classified.filter((c) => !c.isChecksum);

  const sameOs = downloadable
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score || b.asset.download_count - a.asset.download_count);

  const recommended = sameOs[0] ?? null;
  const sameOsAssets = recommended ? sameOs.slice(1) : [];
  const otherAssets = downloadable
    .filter((c) => c.score <= 0)
    .sort((a, b) => b.asset.download_count - a.asset.download_count);

  return {
    recommended,
    sameOsAssets,
    otherAssets,
    checksumAssets,
  };
}
