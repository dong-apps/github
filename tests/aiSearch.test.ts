import { describe, expect, it } from 'vitest';
import { parseNaturalLanguageLocally } from '../src/lib/aiSearch';
import { buildBookmarkletCode } from '../src/components/BookmarkletBar';

const NOW = Date.parse('2026-12-14T00:00:00Z');

describe('parseNaturalLanguageLocally', () => {
  it('parses Chinese natural-language repo queries into accurate GitHub filters', () => {
    const plan = parseNaturalLanguageLocally(
      '帮我找一个最近30天更新的 MIT 协议 TypeScript 笔记软件，最好适合 Mac，小众潜力新星',
      NOW,
    );

    expect(plan.engine).toBe('local');
    expect(plan.filters.language).toBe('TypeScript');
    expect(plan.filters.updatedWithin).toBe('30d');
    expect(plan.filters.license).toBe('mit');
    expect(plan.filters.stars).toBe('rising');
    expect(plan.filters.keyword).toContain('notes');
    expect(plan.filters.platform).toBe('macos');
    expect(plan.query).toContain('macos');
    expect(plan.query).toContain('language:TypeScript');
    expect(plan.query).toContain('license:mit');
    expect(plan.query).toContain('stars:150..3000');
  });

  it('parses English natural-language queries with explicit star threshold', () => {
    const plan = parseNaturalLanguageLocally(
      'Popular self-hosted photo gallery with Docker written in Go over 5000 stars',
      NOW,
    );

    expect(plan.filters.language).toBe('Go');
    expect(plan.filters.stars).toBe('5000+');
    expect(plan.filters.platform).toBe('docker');
    expect(plan.query).toContain('docker');
    expect(plan.filters.keyword).toContain('self-hosted');
  });

  it('parses Japanese queries cleanly', () => {
    const plan = parseNaturalLanguageLocally(
      '3ヶ月以内に更新された Python 製 PDF ツール',
      NOW,
    );

    expect(plan.filters.language).toBe('Python');
    expect(plan.filters.updatedWithin).toBe('90d');
    expect(plan.filters.keyword).toContain('pdf');
  });
});

describe('buildBookmarkletCode', () => {
  it('generates a javascript bookmarklet pointing cleanly to the app base URL', () => {
    const code = buildBookmarkletCode('https://dong-apps.github.io/github/?repo=cli/cli');
    expect(code.startsWith('javascript:')).toBe(true);
    expect(code).toContain('https://dong-apps.github.io/github/');
    expect(code).not.toContain('cli/cli');
  });
});
