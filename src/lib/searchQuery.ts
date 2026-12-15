import type {
  CreatedWithinPreset,
  DiscoverFilters,
  LicensePreset,
  PlatformPreset,
  RescueSuggestion,
  SortOption,
  StarsPreset,
  TrendingWindow,
  UpdatedWithinPreset,
} from '../types/github';

export const DEFAULT_DISCOVER_FILTERS: DiscoverFilters = {
  keyword: '',
  language: '',
  updatedWithin: '180d',
  stars: '500+',
  license: 'any',
  excludeArchived: true,
  sort: 'stars',
  platform: 'any',
  hasHomepageOnly: false,
  createdWithin: 'any',
  minStars: '',
  maxStars: '',
  excludeKeywords: '',
  ownerFilter: '',
  topic: '',
  trendingWindow: 'none',
  alternativeTo: '',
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

const PLATFORM_QUERY_MAP: Record<Exclude<PlatformPreset, 'any'>, string> = {
  macos: '(macos OR mac)',
  windows: 'windows',
  linux: 'linux',
  docker: '(docker OR self-hosted)',
  web: '(webapp OR browser OR pwa)',
  android: 'android',
};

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

  if (filters.topic.trim()) {
    const cleanTopic = filters.topic.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (cleanTopic) {
      parts.push(`topic:${cleanTopic}`);
    }
  }

  if (filters.platform !== 'any') {
    parts.push(PLATFORM_QUERY_MAP[filters.platform]);
  }

  if (filters.language) {
    const lang = filters.language.includes(' ')
      ? `"${filters.language}"`
      : filters.language;
    parts.push(`language:${lang}`);
  }

  if (filters.ownerFilter.trim()) {
    const owner = filters.ownerFilter.trim().replace(/^@/, '').replace(/[^A-Za-z0-9_-]/g, '');
    if (owner) {
      parts.push(`user:${owner}`);
    }
  }

  // Trending window overrides created date for clean time-boxed leaderboards
  if (filters.trendingWindow !== 'none') {
    const windowDays =
      filters.trendingWindow === 'today'
        ? 7
        : filters.trendingWindow === 'week'
          ? 14
          : 30;
    parts.push(`created:>=${isoDateDaysAgo(windowDays, nowMs)}`);
  } else if (filters.createdWithin !== 'any') {
    if (filters.createdWithin === 'mature3y') {
      parts.push(`created:<=${isoDateDaysAgo(365 * 3, nowMs)}`);
    } else {
      const createdDaysMap: Record<'7d' | '30d' | '365d', number> = {
        '7d': 7,
        '30d': 30,
        '365d': 365,
      };
      parts.push(`created:>=${isoDateDaysAgo(createdDaysMap[filters.createdWithin], nowMs)}`);
    }
  }

  if (filters.updatedWithin !== 'any') {
    const daysMap: Record<Exclude<UpdatedWithinPreset, 'any'>, number> = {
      '30d': 30,
      '90d': 90,
      '180d': 180,
      '365d': 365,
    };
    parts.push(`pushed:>=${isoDateDaysAgo(daysMap[filters.updatedWithin], nowMs)}`);
  }

  // Custom min/max star range takes priority over star preset
  const minS = filters.minStars.trim() ? Number(filters.minStars.trim()) : NaN;
  const maxS = filters.maxStars.trim() ? Number(filters.maxStars.trim()) : NaN;
  if (!Number.isNaN(minS) && !Number.isNaN(maxS) && minS >= 0 && maxS >= minS) {
    parts.push(`stars:${minS}..${maxS}`);
  } else if (!Number.isNaN(minS) && minS >= 0) {
    parts.push(`stars:>=${minS}`);
  } else if (!Number.isNaN(maxS) && maxS >= 0) {
    parts.push(`stars:<=${maxS}`);
  } else {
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
  }

  if (filters.license !== 'any') {
    parts.push(`license:${filters.license}`);
  }

  if (filters.excludeArchived) {
    parts.push('archived:false');
  }

  // Exclude keywords (e.g. "electron, tutorial" -> "-electron -tutorial")
  if (filters.excludeKeywords.trim()) {
    const tokens = filters.excludeKeywords
      .split(/[\s,，]+/)
      .map((t) => t.trim().replace(/^-+/, ''))
      .filter((t) => /^[A-Za-z0-9_.-]+$/.test(t))
      .slice(0, 6);
    for (const tok of tokens) {
      parts.push(`-${tok}`);
    }
  }

  if (parts.length === 0) {
    parts.push('stars:>=500');
  }

  return parts.join(' ');
}

export function encodeFiltersToSearchParams(filters: DiscoverFilters): URLSearchParams {
  const params = new URLSearchParams();
  params.set('tab', 'discover');
  if (filters.keyword.trim()) params.set('q', filters.keyword.trim());
  if (filters.language) params.set('lang', filters.language);
  if (filters.updatedWithin !== DEFAULT_DISCOVER_FILTERS.updatedWithin) {
    params.set('upd', filters.updatedWithin);
  }
  if (filters.stars !== DEFAULT_DISCOVER_FILTERS.stars) params.set('stars', filters.stars);
  if (filters.license !== 'any') params.set('lic', filters.license);
  if (!filters.excludeArchived) params.set('arch', '1');
  if (filters.sort !== DEFAULT_DISCOVER_FILTERS.sort) params.set('sort', filters.sort);
  if (filters.platform !== 'any') params.set('plat', filters.platform);
  if (filters.hasHomepageOnly) params.set('demo', '1');
  if (filters.createdWithin !== 'any') params.set('age', filters.createdWithin);
  if (filters.minStars.trim()) params.set('minS', filters.minStars.trim());
  if (filters.maxStars.trim()) params.set('maxS', filters.maxStars.trim());
  if (filters.excludeKeywords.trim()) params.set('ex', filters.excludeKeywords.trim());
  if (filters.ownerFilter.trim()) params.set('owner', filters.ownerFilter.trim());
  if (filters.topic.trim()) params.set('topic', filters.topic.trim());
  if (filters.trendingWindow !== 'none') params.set('trend', filters.trendingWindow);
  if (filters.alternativeTo.trim()) params.set('alt', filters.alternativeTo.trim());
  return params;
}

const VALID_UPDATED: UpdatedWithinPreset[] = ['any', '30d', '90d', '180d', '365d'];
const VALID_STARS: StarsPreset[] = ['any', '100+', '500+', '1000+', '5000+', '10000+', 'rising'];
const VALID_LICENSES: LicensePreset[] = ['any', 'mit', 'apache-2.0', 'gpl-3.0', 'bsd-3-clause'];
const VALID_SORTS: SortOption[] = ['best-match', 'stars', 'updated', 'forks'];
const VALID_PLATFORMS: PlatformPreset[] = ['any', 'macos', 'windows', 'linux', 'docker', 'web', 'android'];
const VALID_CREATED: CreatedWithinPreset[] = ['any', '7d', '30d', '365d', 'mature3y'];
const VALID_TRENDING: TrendingWindow[] = ['none', 'today', 'week', 'month'];

export function decodeFiltersFromSearchParams(params: URLSearchParams): DiscoverFilters {
  const upd = params.get('upd') as UpdatedWithinPreset | null;
  const stars = params.get('stars') as StarsPreset | null;
  const lic = params.get('lic') as LicensePreset | null;
  const sort = params.get('sort') as SortOption | null;
  const plat = params.get('plat') as PlatformPreset | null;
  const age = params.get('age') as CreatedWithinPreset | null;
  const trend = params.get('trend') as TrendingWindow | null;

  return {
    ...DEFAULT_DISCOVER_FILTERS,
    keyword: params.get('q') ?? '',
    language: params.get('lang') ?? '',
    updatedWithin: upd && VALID_UPDATED.includes(upd) ? upd : DEFAULT_DISCOVER_FILTERS.updatedWithin,
    stars: stars && VALID_STARS.includes(stars) ? stars : DEFAULT_DISCOVER_FILTERS.stars,
    license: lic && VALID_LICENSES.includes(lic) ? lic : 'any',
    excludeArchived: params.get('arch') !== '1',
    sort: sort && VALID_SORTS.includes(sort) ? sort : DEFAULT_DISCOVER_FILTERS.sort,
    platform: plat && VALID_PLATFORMS.includes(plat) ? plat : 'any',
    hasHomepageOnly: params.get('demo') === '1',
    createdWithin: age && VALID_CREATED.includes(age) ? age : 'any',
    minStars: params.get('minS') ?? '',
    maxStars: params.get('maxS') ?? '',
    excludeKeywords: params.get('ex') ?? '',
    ownerFilter: params.get('owner') ?? '',
    topic: params.get('topic') ?? '',
    trendingWindow: trend && VALID_TRENDING.includes(trend) ? trend : 'none',
    alternativeTo: params.get('alt') ?? '',
  };
}

export function computeRescueSuggestions(filters: DiscoverFilters): RescueSuggestion[] {
  const suggestions: RescueSuggestion[] = [];
  if (filters.updatedWithin !== 'any' && filters.updatedWithin !== '365d') {
    suggestions.push({ id: 'widenDate', patch: { updatedWithin: '365d', createdWithin: 'any', trendingWindow: 'none' } });
  }
  if (filters.stars !== 'any' || filters.minStars.trim() || filters.maxStars.trim()) {
    suggestions.push({ id: 'lowerStars', patch: { stars: 'any', minStars: '', maxStars: '' } });
  }
  if (filters.language) {
    suggestions.push({ id: 'clearLanguage', patch: { language: '' } });
  }
  if (filters.platform !== 'any') {
    suggestions.push({ id: 'clearPlatform', patch: { platform: 'any' } });
  }
  if (filters.excludeKeywords.trim() || filters.topic.trim() || filters.ownerFilter.trim()) {
    suggestions.push({ id: 'clearExcludes', patch: { excludeKeywords: '', topic: '', ownerFilter: '' } });
  }
  return suggestions.slice(0, 4);
}
