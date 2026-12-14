import { zipSync } from 'fflate';

export const MAX_ZIP_FILES = 50;
export const MAX_ZIP_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_AI_FILES = 30;
export const MAX_AI_BYTES = 400 * 1024; // 400 KB (~100k tokens)

const BINARY_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'avif', 'tiff',
  'pdf', 'zip', 'tar', 'gz', 'tgz', 'xz', 'bz2', '7z', 'rar',
  'exe', 'msi', 'dmg', 'pkg', 'deb', 'rpm', 'appimage', 'apk', 'ipa', 'dll', 'so', 'dylib',
  'woff', 'woff2', 'ttf', 'otf', 'eot',
  'mp3', 'wav', 'ogg', 'flac', 'mp4', 'webm', 'mov', 'avi', 'mkv',
  'wasm', 'sqlite', 'db', 'bin', 'dat', 'class', 'jar', 'pyc', 'o', 'a',
  'psd', 'ai', 'sketch', 'fig', 'blend',
]);

const EXT_TO_LANG: Record<string, string> = {
  ts: 'ts',
  tsx: 'tsx',
  js: 'js',
  jsx: 'jsx',
  mjs: 'js',
  cjs: 'js',
  py: 'python',
  rs: 'rust',
  go: 'go',
  java: 'java',
  kt: 'kotlin',
  swift: 'swift',
  rb: 'ruby',
  php: 'php',
  c: 'c',
  h: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  hpp: 'cpp',
  cs: 'csharp',
  sh: 'bash',
  bash: 'bash',
  zsh: 'bash',
  ps1: 'powershell',
  json: 'json',
  yml: 'yaml',
  yaml: 'yaml',
  toml: 'toml',
  xml: 'xml',
  html: 'html',
  css: 'css',
  scss: 'scss',
  md: 'markdown',
  sql: 'sql',
  dockerfile: 'dockerfile',
};

export function isLikelyBinaryPath(filePath: string): boolean {
  const lower = filePath.toLowerCase();
  const lastDot = lower.lastIndexOf('.');
  if (lastDot === -1) return false;
  const ext = lower.slice(lastDot + 1);
  return BINARY_EXTENSIONS.has(ext);
}

export function detectCodeFenceLang(filePath: string): string {
  const base = filePath.split('/').pop()?.toLowerCase() ?? '';
  if (base === 'dockerfile') return 'dockerfile';
  const lastDot = base.lastIndexOf('.');
  if (lastDot === -1) return '';
  return EXT_TO_LANG[base.slice(lastDot + 1)] ?? '';
}

export function estimateTokenCount(charCount: number): number {
  return Math.max(1, Math.ceil(charCount / 4));
}

export interface PackedTextFile {
  path: string;
  content: string;
}

export function buildAiContextBundle(
  repoFullName: string,
  branch: string,
  files: PackedTextFile[],
): { text: string; estimatedTokens: number } {
  const header = [
    `# Repository Context: ${repoFullName} (${branch})`,
    '',
    '## Included Files',
    ...files.map((f) => `- ${f.path}`),
    '',
  ].join('\n');

  const body = files
    .map((f) => {
      const lang = detectCodeFenceLang(f.path);
      const safeFence = f.content.includes('```') ? '~~~~' : '```';
      return `## ${f.path}\n${safeFence}${lang}\n${f.content.trimEnd()}\n${safeFence}\n`;
    })
    .join('\n');

  const text = `${header}\n${body}`;
  return {
    text,
    estimatedTokens: estimateTokenCount(text.length),
  };
}

export function createZipBlob(
  files: Array<{ path: string; bytes: Uint8Array }>,
  stripPrefix = '',
): Blob {
  const zipInput: Record<string, Uint8Array> = {};
  const normalizedPrefix = stripPrefix
    ? stripPrefix.replace(/^\/+|\/+$/g, '') + '/'
    : '';

  for (const file of files) {
    const cleanPath =
      normalizedPrefix && file.path.startsWith(normalizedPrefix)
        ? file.path.slice(normalizedPrefix.length)
        : file.path;
    zipInput[cleanPath || file.path] = file.bytes;
  }

  const zipped = zipSync(zipInput, { level: 6 });
  const copy = new Uint8Array(zipped.byteLength);
  copy.set(zipped);
  return new Blob([copy.buffer], { type: 'application/zip' });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
