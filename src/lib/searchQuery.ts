import type { DiscoverFilters } from '../types/github';

export const DEFAULT_DISCOVER_FILTERS: DiscoverFilters = {
  keyword: '',
  language: '',
  updatedWithin: '180d',
  stars: '500+',
  license: 'any',
  excludeArchived: true,
  sort: 'stars',
};

export const POPULAR_LANGUAGES = [
  'TypeScript',
  'JavaScript',
  'Python',
  'Go',
  'Rust',
  'Java',
  'C++',
  'C#',
  'Swift',
  'Kotlin',
  'PHP',
  'Shell',
];

export interface QuickPreset {
  id: 'activeTools' | 'risingGems' | 'aiOpenSource' | 'desktopApps';
  filters: Partial<DiscoverFilters>;
}

export const DISCOVER_PRESETS: QuickPreset[] = [
  {
    id: 'activeTools',
    filters: {
      keyword: 'cli OR tool',
      language: '',
      updatedWithin: '90d',
      stars: '1000+',
      license: 'any',
      excludeArchived: true,
      sort: 'stars',
    },
  },
  {
    id: 'risingGems',
    filters: {
      keyword: 'open-source',
      language: '',
      updatedWithin: '30d',
      stars: 'rising',
      license: 'mit',
      excludeArchived: true,
      sort: 'updated',
    },
  },
  {
    id: 'aiOpenSource',
    filters: {
      keyword: 'ai agent OR llm',
      language: 'TypeScript',
      updatedWithin: '30d',
      stars: '500+',
      license: 'any',
      excludeArchived: true,
      sort: 'stars',
    },
  },
  {
    id: 'desktopApps',
    filters: {
      keyword: 'desktop app',
      language: '',
      updatedWithin: '180d',
      stars: '1000+',
      license: 'any',
      excludeArchived: true,
      sort: 'stars',
    },
  },
];

function isoDateDaysAgo(days: number, nowMs = Date.now()): string {
  const date = new Date(nowMs - days * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

export function buildGitHubSearchQuery(
  filters: DiscoverFilters,
  nowMs = Date.now(),
): string {
  const parts: string[] = [];

  const kw = filters.keyword.trim();
  if (kw) {
    parts.push(kw);
  }

  if (filters.language) {
    const lang = filters.language.includes(' ')
      ? `"${filters.language}"`
      : filters.language;
    parts.push(`language:${lang}`);
  }

  if (filters.updatedWithin !== 'any') {
    const daysMap: Record<Exclude<DiscoverFilters['updatedWithin'], 'any'>, number> = {
      '30d': 30,
      '90d': 90,
      '180d': 180,
      '365d': 365,
    };
    parts.push(`pushed:>=${isoDateDaysAgo(daysMap[filters.updatedWithin], nowMs)}`);
  }

  switch (filters.stars) {
    case '100+':
      parts.push('stars:>=100');
      break;
    case '500+':
      parts.push('stars:>=500');
      break;
    case '1000+':
      parts.push('stars:>=1000');
      break;
    case '5000+':
      parts.push('stars:>=5000');
      break;
    case '10000+':
      parts.push('stars:>=10000');
      break;
    case 'rising':
      parts.push('stars:150..3000');
      break;
    case 'any':
      break;
  }

  if (filters.license !== 'any') {
    parts.push(`license:${filters.license}`);
  }

  if (filters.excludeArchived) {
    parts.push('archived:false');
  }

  // GitHub Search API requires at least one non-empty qualifier or keyword
  if (parts.length === 0) {
    parts.push('stars:>=500');
  }

  return parts.join(' ');
}
