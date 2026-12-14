import { describe, expect, it } from 'vitest';
import { unzipSync, strFromU8, strToU8 } from 'fflate';
import {
  buildAiContextBundle,
  createZipBlob,
  detectCodeFenceLang,
  isLikelyBinaryPath,
} from '../src/lib/filePackager';
import { buildReadmeBadgeMarkdown, buildShareUrl } from '../src/lib/cardExporter';
import type { InspectionResult } from '../src/types/github';

describe('filePackager', () => {
  it('identifies binary extensions vs readable source files', () => {
    expect(isLikelyBinaryPath('assets/logo.png')).toBe(true);
    expect(isLikelyBinaryPath('release/app.dmg')).toBe(true);
    expect(isLikelyBinaryPath('src/index.ts')).toBe(false);
    expect(isLikelyBinaryPath('Dockerfile')).toBe(false);
    expect(detectCodeFenceLang('src/app.tsx')).toBe('tsx');
    expect(detectCodeFenceLang('Dockerfile')).toBe('dockerfile');
  });

  it('formats a clean LLM-ready Markdown bundle with token estimate', () => {
    const { text, estimatedTokens } = buildAiContextBundle('acme/demo', 'main', [
      { path: 'src/a.ts', content: 'export const x = 1;\n' },
      { path: 'README.md', content: '# Demo\n```js\nconsole.log(1)\n```' },
    ]);

    expect(text).toContain('# Repository Context: acme/demo (main)');
    expect(text).toContain('```ts\nexport const x = 1;\n```');
    // File containing triple backticks uses tilde fence safely
    expect(text).toContain('~~~~markdown');
    expect(estimatedTokens).toBeGreaterThan(10);
  });

  it('creates a valid ZIP archive stripping optional subfolder prefix', async () => {
    const blob = createZipBlob(
      [
        { path: 'packages/cli/index.ts', bytes: strToU8('console.log("hi");') },
        { path: 'packages/cli/package.json', bytes: strToU8('{"name":"cli"}') },
      ],
      'packages/cli',
    );

    const unzipped = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(Object.keys(unzipped).sort()).toEqual(['index.ts', 'package.json']);
    expect(strFromU8(unzipped['index.ts'])).toBe('console.log("hi");');
  });
});

describe('cardExporter helpers', () => {
  it('builds a clean share URL and shields.io README badge', () => {
    const shareUrl = buildShareUrl('cli/cli', 'https://dong-apps.github.io/github/?tab=discover#top');
    expect(shareUrl).toBe('https://dong-apps.github.io/github/?repo=cli%2Fcli');

    const mockResult = {
      health: { score: 92, verdict: 'healthy' },
    } as InspectionResult;
    const md = buildReadmeBadgeMarkdown(mockResult, shareUrl);
    expect(md).toContain('RepoPulse-92%2F100-2ea44f');
    expect(md).toContain(`](${shareUrl})`);
  });
});
