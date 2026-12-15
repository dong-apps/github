import type { DiscoverFilters, GitHubRepo, TrendingWindow } from '../types/github';
import { DEFAULT_DISCOVER_FILTERS } from './searchQuery';

export interface CategoryShelf {
  id:
    | 'paidAlternatives'
    | 'pdfDocs'
    | 'aiAgents'
    | 'selfHosted'
    | 'desktopApps'
    | 'cliGems'
    | 'mediaTools'
    | 'designDiagrams'
    | 'privacySecurity'
    | 'notesPkm'
    | 'devStarters'
    | 'productivity';
  emoji: string;
  filters: Partial<DiscoverFilters>;
}

export const CATEGORY_SHELVES: CategoryShelf[] = [
  {
    id: 'paidAlternatives',
    emoji: '🆓',
    filters: {
      keyword: 'open-source alternative',
      updatedWithin: '180d',
      stars: '1000+',
      sort: 'stars',
    },
  },
  {
    id: 'pdfDocs',
    emoji: '📄',
    filters: {
      keyword: 'pdf editor OR converter',
      updatedWithin: '180d',
      stars: '500+',
      sort: 'stars',
    },
  },
  {
    id: 'aiAgents',
    emoji: '🤖',
    filters: {
      keyword: 'ai agent OR mcp',
      updatedWithin: '30d',
      stars: '500+',
      sort: 'stars',
    },
  },
  {
    id: 'selfHosted',
    emoji: '🐳',
    filters: {
      keyword: 'self-hosted',
      platform: 'docker',
      updatedWithin: '180d',
      stars: '1000+',
      sort: 'stars',
    },
  },
  {
    id: 'desktopApps',
    emoji: '💻',
    filters: {
      keyword: 'desktop app',
      updatedWithin: '180d',
      stars: '1000+',
      sort: 'stars',
    },
  },
  {
    id: 'cliGems',
    emoji: '⌨️',
    filters: {
      keyword: 'cli terminal',
      updatedWithin: '180d',
      stars: '1000+',
      sort: 'stars',
    },
  },
  {
    id: 'mediaTools',
    emoji: '🎬',
    filters: {
      keyword: 'video OR audio editor OR player',
      updatedWithin: '180d',
      stars: '500+',
      sort: 'stars',
    },
  },
  {
    id: 'designDiagrams',
    emoji: '🎨',
    filters: {
      keyword: 'whiteboard OR diagram OR design',
      updatedWithin: '180d',
      stars: '1000+',
      sort: 'stars',
    },
  },
  {
    id: 'privacySecurity',
    emoji: '🔐',
    filters: {
      keyword: 'password manager OR encryption OR privacy',
      updatedWithin: '180d',
      stars: '1000+',
      sort: 'stars',
    },
  },
  {
    id: 'notesPkm',
    emoji: '📝',
    filters: {
      keyword: 'markdown notes knowledge base',
      updatedWithin: '180d',
      stars: '1000+',
      sort: 'stars',
    },
  },
  {
    id: 'devStarters',
    emoji: '🚀',
    filters: {
      keyword: 'starter OR boilerplate OR template',
      updatedWithin: '90d',
      stars: '500+',
      sort: 'stars',
    },
  },
  {
    id: 'productivity',
    emoji: '⚡',
    filters: {
      keyword: 'productivity launcher OR automation',
      updatedWithin: '180d',
      stars: '1000+',
      sort: 'stars',
    },
  },
];

export interface AlternativeMapping {
  brand: string;
  aliases: string[];
  query: string;
  topic?: string;
}

export const PAID_ALTERNATIVES: AlternativeMapping[] = [
  { brand: 'Notion', aliases: ['notion'], query: 'notion alternative OR workspace wiki' },
  { brand: 'Photoshop', aliases: ['photoshop', 'ps'], query: 'image editor OR photo editor photoshop' },
  { brand: 'Postman', aliases: ['postman'], query: 'api client postman alternative' },
  { brand: 'Figma', aliases: ['figma'], query: 'design prototyping figma alternative' },
  { brand: 'Obsidian', aliases: ['obsidian'], query: 'markdown knowledge base notes' },
  { brand: 'Linear', aliases: ['linear'], query: 'issue tracker project management linear' },
  { brand: '1Password', aliases: ['1password', 'lastpass', 'dashlane'], query: 'password manager vault' },
  { brand: 'Slack', aliases: ['slack'], query: 'team chat messaging slack alternative' },
  { brand: 'Jira', aliases: ['jira'], query: 'project management issue tracker jira' },
  { brand: 'Excel', aliases: ['excel', 'airtable'], query: 'spreadsheet OR airtable alternative' },
  { brand: 'Premiere', aliases: ['premiere', 'final cut', 'capcut'], query: 'video editor nonlinear' },
  { brand: 'Dropbox', aliases: ['dropbox', 'google drive', 'onedrive'], query: 'self-hosted cloud storage file sync' },
  { brand: 'ChatGPT', aliases: ['chatgpt', 'claude'], query: 'llm chat webui local ai' },
  { brand: 'Trello', aliases: ['trello', 'asana', 'clickup', 'monday'], query: 'kanban board project management' },
  { brand: 'Calendly', aliases: ['calendly'], query: 'scheduling calendar booking calendly' },
  { brand: 'Mailchimp', aliases: ['mailchimp'], query: 'newsletter email marketing self-hosted' },
  { brand: 'Datadog', aliases: ['datadog', 'new relic'], query: 'observability monitoring metrics logs' },
  { brand: 'Vercel', aliases: ['vercel', 'netlify', 'heroku'], query: 'self-hosted paas deployment' },
  { brand: 'Firebase', aliases: ['firebase'], query: 'backend as a service realtime auth' },
  { brand: 'Zoom', aliases: ['zoom', 'teams', 'meet'], query: 'video conferencing webrtc self-hosted' },
  { brand: 'Loom', aliases: ['loom'], query: 'screen recorder video sharing' },
  { brand: 'Miro', aliases: ['miro', 'lucidchart'], query: 'whiteboard diagram canvas' },
  { brand: 'Canva', aliases: ['canva'], query: 'graphic design editor template' },
  { brand: 'Illustrator', aliases: ['illustrator'], query: 'vector graphics editor svg' },
  { brand: 'Lightroom', aliases: ['lightroom'], query: 'raw photo editor photography' },
  { brand: 'Google Photos', aliases: ['google photos', 'icloud photos'], query: 'self-hosted photo management backup' },
  { brand: 'Grammarly', aliases: ['grammarly'], query: 'grammar checker proofreading writing' },
  { brand: 'Raycast', aliases: ['raycast', 'alfred'], query: 'application launcher spotlight productivity' },
  { brand: 'Docker Desktop', aliases: ['docker desktop'], query: 'container runtime docker desktop alternative' },
  { brand: 'TablePlus', aliases: ['tableplus', 'datagrip', 'navicat'], query: 'sql database gui client' },
  { brand: 'GitKraken', aliases: ['gitkraken', 'sourcetree'], query: 'git gui client' },
  { brand: 'Confluence', aliases: ['confluence'], query: 'wiki documentation knowledge base' },
  { brand: 'Typeform', aliases: ['typeform', 'google forms'], query: 'form builder survey self-hosted' },
  { brand: 'Zapier', aliases: ['zapier', 'make.com', 'ifttt'], query: 'workflow automation self-hosted' },
  { brand: 'Retool', aliases: ['retool'], query: 'low-code internal tool builder' },
  { brand: 'Auth0', aliases: ['auth0', 'okta', 'clerk'], query: 'authentication identity sso oauth' },
  { brand: 'Google Analytics', aliases: ['google analytics', 'mixpanel'], query: 'privacy web analytics self-hosted' },
  { brand: 'Sentry', aliases: ['sentry'], query: 'error tracking monitoring' },
  { brand: 'Statuspage', aliases: ['statuspage', 'pingdom'], query: 'uptime monitoring status page' },
  { brand: 'Shopify', aliases: ['shopify'], query: 'ecommerce storefront headless' },
  { brand: 'Substack', aliases: ['substack', 'medium'], query: 'publishing newsletter blog platform' },
  { brand: 'Linktree', aliases: ['linktree'], query: 'bio link page self-hosted' },
  { brand: 'Bitly', aliases: ['bitly'], query: 'url shortener self-hosted' },
  { brand: 'Adobe Acrobat', aliases: ['acrobat', 'adobe pdf', 'foxit'], query: 'pdf editor merge sign' },
  { brand: 'Spotify', aliases: ['spotify', 'apple music'], query: 'self-hosted music streaming server' },
  { brand: 'Netflix', aliases: ['netflix', 'plex'], query: 'self-hosted media server streaming' },
  { brand: 'Pocket', aliases: ['pocket', 'readwise', 'instapaper'], query: 'read it later bookmark manager self-hosted' },
  { brand: 'CleanMyMac', aliases: ['cleanmymac', 'ccleaner'], query: 'disk cleaner system optimizer' },
  { brand: 'Evernote', aliases: ['evernote', 'onenote'], query: 'note taking app cross-platform' },
  { brand: 'Todoist', aliases: ['todoist', 'things3'], query: 'todo task manager app' },
  { brand: 'Tailscale', aliases: ['tailscale', 'ngrok'], query: 'mesh vpn tunnel reverse proxy' },
  { brand: 'Bitwarden', aliases: ['keepass', 'bitwarden'], query: 'password manager open-source' },
  { brand: 'Intercom', aliases: ['intercom', 'zendesk'], query: 'customer support live chat helpdesk' },
  { brand: 'DocuSign', aliases: ['docusign'], query: 'document signing esignature self-hosted' },
  { brand: 'Metabase', aliases: ['tableau', 'power bi', 'looker'], query: 'business intelligence dashboard bi' },
  { brand: 'Cursor', aliases: ['cursor', 'copilot'], query: 'ai coding assistant ide agent' },
  { brand: 'DeepL', aliases: ['deepl', 'google translate'], query: 'translation translator self-hosted' },
  { brand: 'iTerm', aliases: ['iterm', 'warp'], query: 'modern terminal emulator gpu' },
  { brand: 'VS Code', aliases: ['vscode', 'jetbrains'], query: 'code editor ide fast' },
  { brand: 'After Effects', aliases: ['after effects'], query: 'motion graphics animation video' },
];

export const FEATURED_ALTERNATIVES = [
  'Notion',
  'Postman',
  'Figma',
  'Adobe Acrobat',
  'Photoshop',
  'Zapier',
  'Google Photos',
  '1Password',
  'Vercel',
  'Loom',
];

export function lookupAlternative(input: string): AlternativeMapping | null {
  const lower = input.trim().toLowerCase();
  if (!lower) return null;
  for (const item of PAID_ALTERNATIVES) {
    if (
      item.brand.toLowerCase() === lower ||
      item.aliases.some((alias) => lower === alias || lower.includes(alias))
    ) {
      return item;
    }
  }
  return null;
}

export function buildTrendingFilters(
  window: Exclude<TrendingWindow, 'none'>,
  language = '',
): DiscoverFilters {
  const createdMap: Record<Exclude<TrendingWindow, 'none'>, DiscoverFilters['createdWithin']> = {
    today: '7d',
    week: '30d',
    month: '30d',
  };
  return {
    ...DEFAULT_DISCOVER_FILTERS,
    keyword: '',
    language,
    trendingWindow: window,
    createdWithin: createdMap[window],
    updatedWithin: '30d',
    stars: window === 'today' ? '100+' : '500+',
    excludeArchived: true,
    sort: 'stars',
  };
}

export function buildAlternativeFilters(brandOrInput: string): DiscoverFilters {
  const match = lookupAlternative(brandOrInput);
  if (match) {
    return {
      ...DEFAULT_DISCOVER_FILTERS,
      keyword: match.query,
      alternativeTo: match.brand,
      updatedWithin: '180d',
      stars: '500+',
      excludeArchived: true,
      sort: 'stars',
    };
  }
  return {
    ...DEFAULT_DISCOVER_FILTERS,
    keyword: `${brandOrInput.trim()} alternative`,
    alternativeTo: brandOrInput.trim(),
    updatedWithin: '180d',
    stars: '100+',
    excludeArchived: true,
    sort: 'stars',
  };
}

export function buildSimilarRepoFilters(repo: GitHubRepo): DiscoverFilters {
  const topics = (repo.topics ?? []).filter((t) => t.length >= 2).slice(0, 2);
  const keyword =
    topics.length > 0
      ? topics.join(' ')
      : (repo.description ?? repo.name)
          .replace(/[^\x20-\x7E]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length >= 4)
          .slice(0, 3)
          .join(' ');

  return {
    ...DEFAULT_DISCOVER_FILTERS,
    keyword,
    topic: topics[0] ?? '',
    language: repo.language ?? '',
    excludeKeywords: repo.name,
    updatedWithin: '180d',
    stars: '100+',
    excludeArchived: true,
    sort: 'stars',
  };
}

export function buildReplacementSearchQuery(repo: GitHubRepo, nowMs = Date.now()): string {
  const date90 = new Date(nowMs - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const topics = (repo.topics ?? []).filter((t) => t.length >= 2).slice(0, 2);
  const terms =
    topics.length > 0
      ? topics.map((t) => `topic:${t}`).join(' ')
      : repo.name.replace(/[-_]+/g, ' ');
  const parts = [terms, `pushed:>=${date90}`, 'archived:false', 'stars:>=100', `-repo:${repo.full_name}`];
  if (repo.language) {
    parts.push(`language:${repo.language.includes(' ') ? `"${repo.language}"` : repo.language}`);
  }
  return parts.join(' ');
}
