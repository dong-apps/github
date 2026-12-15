import { describe, expect, it } from 'vitest';
import { buildGitHubSearchQuery, DEFAULT_DISCOVER_FILTERS } from '../src/lib/searchQuery';

const NOW = Date.parse('2026-12-14T00:00:00Z');

describe('buildGitHubSearchQuery', () => {
  it('builds a clean query with language, recency, stars, license, and archived filter', () => {
    const q = buildGitHubSearchQuery(
      {
        ...DEFAULT_DISCOVER_FILTERS,
        keyword: 'markdown editor',
        language: 'TypeScript',
        updatedWithin: '30d',
        stars: '1000+',
        license: 'mit',
        excludeArchived: true,
        sort: 'stars',
      },
      NOW,
    );

    expect(q).toBe(
      'markdown editor language:TypeScript pushed:>=2026-11-14 stars:>=1000 license:mit archived:false',
    );
  });

  it('supports rising stars range preset', () => {
    const q = buildGitHubSearchQuery(
      {
        ...DEFAULT_DISCOVER_FILTERS,
        updatedWithin: 'any',
        stars: 'rising',
        excludeArchived: false,
      },
      NOW,
    );
    expect(q).toBe('stars:150..3000');
  });
});
