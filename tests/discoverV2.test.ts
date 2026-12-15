import { describe, expect, it } from 'vitest';
import {
  buildGitHubSearchQuery,
  computeRescueSuggestions,
  decodeFiltersFromSearchParams,
  DEFAULT_DISCOVER_FILTERS,
  encodeFiltersToSearchParams,
} from '../src/lib/searchQuery';
import {
  buildAlternativeFilters,
  buildReplacementSearchQuery,
  buildSimilarRepoFilters,
  buildTrendingFilters,
  lookupAlternative,
} from '../src/lib/discoverCatalog';
import { applyFollowUpLocally, parseNaturalLanguageLocally } from '../src/lib/aiSearch';
import type { GitHubRepo } from '../src/types/github';

const NOW = Date.parse('2026-12-15T00:00:00Z');

function makeMockRepo(overrides: Partial<GitHubRepo> = {}): GitHubRepo {
  return {
    id: 1,
    name: 'legacy-editor',
    full_name: 'acme/legacy-editor',
    description: 'An old desktop markdown note taking editor',
    html_url: 'https://github.com/acme/legacy-editor',
    homepage: null,
    stargazers_count: 4200,
    forks_count: 300,
    open_issues_count: 85,
    watchers_count: 4200,
    language: 'TypeScript',
    topics: ['markdown', 'notes'],
    license: { key: 'mit', name: 'MIT License', spdx_id: 'MIT' },
    archived: true,
    disabled: false,
    fork: false,
    default_branch: 'main',
    created_at: '2018-01-01T00:00:00Z',
    updated_at: '2022-05-01T00:00:00Z',
    pushed_at: '2022-05-01T00:00:00Z',
    size: 1200,
    owner: {
      login: 'acme',
      avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4',
      html_url: 'https://github.com/acme',
      type: 'Organization',
    },
    ...overrides,
  };
}

describe('Discover v2 — Trending, Alternatives, Similar & Replacement Radar', () => {
  it('#01 builds trending filters and created:>= query', () => {
    const f = buildTrendingFilters('today', 'Rust');
    expect(f.trendingWindow).toBe('today');
    expect(f.createdWithin).toBe('7d');
    const q = buildGitHubSearchQuery(f, NOW);
    expect(q).toContain('language:Rust');
    expect(q).toContain('created:>=2026-12-08');
    expect(q).toContain('archived:false');
  });

  it('#06 resolves known paid apps to open-source alternative filters', () => {
    const match = lookupAlternative('Looking for a Notion replacement');
    expect(match).not.toBeNull();
    expect(match?.brand).toBe('Notion');

    const filters = buildAlternativeFilters('Photoshop');
    expect(filters.alternativeTo).toBe('Photoshop');
    expect(filters.keyword.length).toBeGreaterThan(0);
  });

  it('#07 builds similar repo filters excluding original repo name', () => {
    const repo = makeMockRepo();
    const similar = buildSimilarRepoFilters(repo);
    expect(similar.topic).toBe('markdown');
    expect(similar.language).toBe('TypeScript');
    expect(similar.excludeKeywords).toBe('legacy-editor');
  });

  it('#08 builds active replacement radar query for archived repos', () => {
    const repo = makeMockRepo();
    const q = buildReplacementSearchQuery(repo, NOW);
    expect(q).toContain('topic:markdown');
    expect(q).toContain('pushed:>=2026-09-16');
    expect(q).toContain('archived:false');
    expect(q).toContain('-repo:acme/legacy-editor');
    expect(q).toContain('language:TypeScript');
  });
});

describe('Discover v2 — Extended Filters, URL Sync & Low-Result Rescue', () => {
  it('#09/#13/#14 encodes platform, mature age, custom star range, excludes, and owner', () => {
    const q = buildGitHubSearchQuery(
      {
        ...DEFAULT_DISCOVER_FILTERS,
        keyword: 'pdf',
        platform: 'macos',
        createdWithin: 'mature3y',
        minStars: '200',
        maxStars: '5000',
        excludeKeywords: 'electron, tutorial',
        ownerFilter: '@vercel',
        updatedWithin: 'any',
      },
      NOW,
    );

    expect(q).toContain('(macos OR mac)');
    expect(q).toContain('created:<=2023-12-16');
    expect(q).toContain('stars:200..5000');
    expect(q).toContain('-electron');
    expect(q).toContain('-tutorial');
    expect(q).toContain('user:vercel');
  });

  it('#28 round-trips DiscoverFilters through URLSearchParams cleanly', () => {
    const original = {
      ...DEFAULT_DISCOVER_FILTERS,
      keyword: 'pdf editor',
      language: 'Rust',
      platform: 'macos' as const,
      hasHomepageOnly: true,
      createdWithin: '30d' as const,
      minStars: '300',
      maxStars: '9000',
      excludeKeywords: 'electron',
      ownerFilter: 'shipbrew',
      topic: 'pdf',
      license: 'mit' as const,
      sort: 'updated' as const,
    };

    const params = encodeFiltersToSearchParams(original);
    expect(params.get('tab')).toBe('discover');
    const decoded = decodeFiltersFromSearchParams(params);
    expect(decoded).toEqual(original);
  });

  it('#22 computes actionable rescue suggestions for overly tight filters', () => {
    const suggestions = computeRescueSuggestions({
      ...DEFAULT_DISCOVER_FILTERS,
      language: 'Rust',
      platform: 'macos',
      updatedWithin: '30d',
      stars: '10000+',
      excludeKeywords: 'electron',
    });

    const ids = suggestions.map((s) => s.id);
    expect(ids).toHaveLength(4);
    expect(ids).toContain('widenDate');
    expect(ids).toContain('lowerStars');
    expect(ids).toContain('clearLanguage');
    expect(ids).toContain('clearPlatform');

    const withExcludesOnly = computeRescueSuggestions({
      ...DEFAULT_DISCOVER_FILTERS,
      updatedWithin: 'any',
      stars: 'any',
      excludeKeywords: 'electron',
    });
    expect(withExcludesOnly.map((s) => s.id)).toContain('clearExcludes');
  });
});

describe('Discover v2 — AI Natural Language Negations & Incremental Follow-up', () => {
  it('#21 extracts negations, platform, and paid alternatives locally without API key', () => {
    const plan = parseNaturalLanguageLocally('帮我找一个 Mac 上开源的 Notion 替代品 不要 Electron');
    expect(plan.filters.alternativeTo).toBe('Notion');
    expect(plan.filters.platform).toBe('macos');
    expect(plan.filters.excludeKeywords.toLowerCase()).toContain('electron');
  });

  it('#24 merges incremental follow-up refinements while keeping existing keywords', () => {
    const base = {
      ...DEFAULT_DISCOVER_FILTERS,
      keyword: 'markdown editor',
      language: 'TypeScript',
      stars: '1000+' as const,
    };
    const refined = applyFollowUpLocally(base, 'Rust only, no electron');
    expect(refined.filters.keyword).toBe('markdown editor');
    expect(refined.filters.language).toBe('Rust');
    expect(refined.filters.excludeKeywords.toLowerCase()).toContain('electron');
  });
});
