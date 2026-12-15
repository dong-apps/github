import type {
  AiConfig,
  AiSearchPlan,
  AiTopSummaryResult,
  CreatedWithinPreset,
  DiscoverFilters,
  GitHubRepo,
  LicensePreset,
  PlatformPreset,
  SortOption,
  StarsPreset,
  UpdatedWithinPreset,
} from '../types/github';
import { buildGitHubSearchQuery, DEFAULT_DISCOVER_FILTERS } from './searchQuery';
import { lookupAlternative } from './discoverCatalog';

const AI_CONFIG_KEY = 'repopulse_ai_config_v1';
const DEFAULT_GEMINI_MODEL = 'gemini-3.6-flash';
const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';

export function getStoredAiConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return { provider: 'none', apiKey: '' };
    const parsed = JSON.parse(raw) as Partial<AiConfig>;
    const provider =
      parsed.provider === 'gemini' || parsed.provider === 'openai'
        ? parsed.provider
        : 'none';
    return {
      provider,
      apiKey: (parsed.apiKey ?? '').trim(),
      model: (parsed.model ?? '').trim() || undefined,
      baseUrl: (parsed.baseUrl ?? '').trim() || undefined,
    };
  } catch {
    return { provider: 'none', apiKey: '' };
  }
}

export function setStoredAiConfig(config: AiConfig): void {
  try {
    if (config.provider === 'none' || !config.apiKey.trim()) {
      localStorage.removeItem(AI_CONFIG_KEY);
    } else {
      localStorage.setItem(
        AI_CONFIG_KEY,
        JSON.stringify({
          provider: config.provider,
          apiKey: config.apiKey.trim(),
          model: config.model?.trim() || undefined,
          baseUrl: config.baseUrl?.trim() || undefined,
        }),
      );
    }
  } catch {
    // ignore storage errors
  }
}

export function hasActiveAiKey(): boolean {
  const cfg = getStoredAiConfig();
  return cfg.provider !== 'none' && cfg.apiKey.length > 0;
}

const LANGUAGE_RULES: Array<{ pattern: RegExp; value: string }> = [
  { pattern: /\btypescript\b|\bts\b/i, value: 'TypeScript' },
  { pattern: /\bjavascript\b|\bjs\b|\bnode\.?js\b/i, value: 'JavaScript' },
  { pattern: /\bpython\b|\bpy\b/i, value: 'Python' },
  { pattern: /\brust\b/i, value: 'Rust' },
  { pattern: /\bgolang\b|(?:written\s+in|in|using|with)\s+go\b|\bgo\s*(?:语言|lang|写|製|로)/i, value: 'Go' },
  { pattern: /\bc\+\+\b|\bcpp\b/i, value: 'C++' },
  { pattern: /\bc#\b|\bcsharp\b|\bdotnet\b/i, value: 'C#' },
  { pattern: /\bjava\b(?!script)/i, value: 'Java' },
  { pattern: /\bswift\b/i, value: 'Swift' },
  { pattern: /\bkotlin\b/i, value: 'Kotlin' },
  { pattern: /\bphp\b/i, value: 'PHP' },
  { pattern: /\bshell\b|\bbash\b/i, value: 'Shell' },
];

const CONCEPT_MAP: Array<{ pattern: RegExp; terms: string[] }> = [
  { pattern: /笔记|备忘|知识库|ノート|메모|노트/i, terms: ['notes'] },
  { pattern: /markdown|md编辑器/i, terms: ['markdown'] },
  { pattern: /下载器|下载工具|ダウンローダ|다운로더/i, terms: ['downloader'] },
  { pattern: /视频剪辑|视频编辑|剪辑|動画編集|영상\s*편집/i, terms: ['video editor'] },
  { pattern: /视频播放器|播放器|動画プレイヤー/i, terms: ['video player'] },
  { pattern: /音乐播放器|听歌|音楽プレイヤー/i, terms: ['music player'] },
  { pattern: /截图|截屏|スクリーンショット|스크린샷/i, terms: ['screenshot'] },
  { pattern: /录屏|屏幕录制|画面録画|화면\s*녹화/i, terms: ['screen recorder'] },
  { pattern: /翻译|翻訳|번역/i, terms: ['translator'] },
  { pattern: /画图|流程图|架构图|白板|図表|ホワイトボード/i, terms: ['diagram', 'whiteboard'] },
  { pattern: /密码管理|密码本|パスワード管理|비밀번호/i, terms: ['password manager'] },
  { pattern: /终端|命令行|ターミナル|터미널/i, terms: ['terminal', 'cli'] },
  { pattern: /桌面软件|桌面应用|客户端|デスクトップ|데스크톱/i, terms: ['desktop'] },
  { pattern: /pdf|合并pdf|转pdf/i, terms: ['pdf'] },
  { pattern: /ocr|文字识别/i, terms: ['ocr'] },
  { pattern: /语音转文字|字幕|文字起こし/i, terms: ['whisper', 'transcription'] },
  { pattern: /爬虫|抓取|スクレイピング/i, terms: ['scraper', 'crawler'] },
  { pattern: /网盘|云盘|文件同步|自托管/i, terms: ['self-hosted', 'cloud storage'] },
  { pattern: /相册|图床|照片管理/i, terms: ['photo', 'gallery'] },
  { pattern: /博客|个人网站|建站/i, terms: ['blog'] },
  { pattern: /简历|履歴書|이력서/i, terms: ['resume'] },
  { pattern: /待办|任务管理|看板|todo/i, terms: ['todo', 'kanban'] },
  { pattern: /日历|日程/i, terms: ['calendar'] },
  { pattern: /电子书|阅读器|epub/i, terms: ['ebook', 'reader'] },
  { pattern: /数据库|sql客户端/i, terms: ['database', 'sql'] },
  { pattern: /聊天机器人|大模型|智能体|ai助手|agent|mcp/i, terms: ['ai', 'agent'] },
  { pattern: /压缩|解压|图片压缩/i, terms: ['compress'] },
  { pattern: /监控|仪表盘|面板/i, terms: ['monitoring', 'dashboard'] },
  { pattern: /邮件|邮箱/i, terms: ['email'] },
  { pattern: /浏览器/i, terms: ['browser'] },
  { pattern: /编辑器|代码编辑器/i, terms: ['editor'] },
  { pattern: /文件管理|资源管理器/i, terms: ['file manager'] },
  { pattern: /自动化|工作流/i, terms: ['workflow', 'automation'] },
  { pattern: /表单|问卷/i, terms: ['form builder'] },
  { pattern: /记账|财务/i, terms: ['finance', 'budget'] },
  { pattern: /书签|稍后阅读/i, terms: ['bookmark', 'read-it-later'] },
  { pattern: /\bself[- ]?hosted\b|私有部署|自建/i, terms: ['self-hosted'] },
];

const STOPWORDS = new Set([
  'a', 'an', 'the', 'for', 'with', 'that', 'this', 'and', 'or', 'to', 'of', 'in', 'on',
  'is', 'are', 'be', 'find', 'me', 'want', 'need', 'looking', 'search', 'repo', 'repos',
  'repository', 'repositories', 'github', 'project', 'projects', 'open', 'source',
  'opensource', 'free', 'good', 'best', 'great', 'nice', 'simple', 'fast', 'modern',
  'written', 'using', 'based', 'active', 'actively', 'maintained', 'updated', 'recently',
  'popular', 'trending', 'rising', 'stars', 'star', 'license', 'mit', 'apache', 'gpl',
  'bsd', 'tool', 'tools', 'app', 'apps', 'software', 'can', 'use', 'runs', 'works',
  'last', 'month', 'months', 'year', 'days', 'new', 'latest', 'without', 'exclude',
  'no', 'not', 'avoid', 'like', 'alternative', 'similar', 'switch', 'only', 'more',
  'niche', 'demo', 'live', 'online', 'website', 'macos', 'mac', 'windows', 'linux',
  'docker', 'android', 'web', 'mature', 'classic',
]);

// #21 Extract negated terms such as "不要 Electron", "without python", "no tutorial", "exclude java"
function extractNegations(text: string): { excludes: string[]; cleanedText: string } {
  const excludes = new Set<string>();
  let cleaned = text;

  // Chinese / English tutorial / awesome negation phrases
  if (/(?:不要|别要|排除|去掉|剔除|no|without|exclude)\s*(?:教程|面试|清单|awesome|tutorial|guide)/i.test(cleaned)) {
    excludes.add('awesome');
    excludes.add('tutorial');
  }

  // Generic negation patterns: "不要 Electron", "排除 Java", "without docker", "no electron", "-electron"
  const negationRegex =
    /(?:不要|别用|别要|不要用|排除|不要带|without|exclude|avoid|no|not)\s+([A-Za-z][A-Za-z0-9.+#-]{1,20})/gi;
  cleaned = cleaned.replace(negationRegex, (_full, word: string) => {
    const tok = word.toLowerCase();
    if (tok !== 'stars' && tok !== 'archived' && tok !== 'limit') {
      excludes.add(tok);
    }
    return ' ';
  });

  // Explicit "-term"
  cleaned = cleaned.replace(/(?:^|\s)-([A-Za-z][A-Za-z0-9_.-]{1,24})/g, (_full, word: string) => {
    excludes.add(word.toLowerCase());
    return ' ';
  });

  return { excludes: Array.from(excludes), cleanedText: cleaned };
}

function detectPlatform(text: string): PlatformPreset {
  if (/\bdocker\b|容器|自托管|self[- ]?hosted/i.test(text)) return 'docker';
  if (/\bmac(?:os)?\b|苹果电脑|osx/i.test(text)) return 'macos';
  if (/\bwindows\b|\bwin11\b|\bwin10\b/i.test(text)) return 'windows';
  if (/\blinux\b|\bubuntu\b/i.test(text)) return 'linux';
  if (/\bandroid\b|安卓/i.test(text)) return 'android';
  if (/网页版|在线版|浏览器直接用|\bweb\s*app\b|\bpwa\b/i.test(text)) return 'web';
  return 'any';
}

export function parseNaturalLanguageLocally(
  prompt: string,
  nowMs = Date.now(),
): AiSearchPlan {
  const raw = prompt.trim();
  const { excludes, cleanedText } = extractNegations(raw);

  const filters: DiscoverFilters = {
    ...DEFAULT_DISCOVER_FILTERS,
    keyword: '',
    updatedWithin: '180d',
    stars: '100+',
    excludeArchived: true,
    sort: 'stars',
    excludeKeywords: excludes.join(' '),
  };

  // 1. Detect paid-software alternative intent (#06 + #21)
  const altIntent = /(?:替代|平替|类似|像|仿|alternative\s+to|like|instead\s+of|replace)/i.test(raw);
  const altMatch = lookupAlternative(cleanedText);
  if (altMatch && (altIntent || cleanedText.trim().split(/\s+/).length <= 3)) {
    filters.alternativeTo = altMatch.brand;
    filters.keyword = altMatch.query;
  }

  // 2. Platform detection (#09)
  filters.platform = detectPlatform(cleanedText);

  // 3. Live Demo / Homepage intent (#12)
  if (/(?:在线体验|有官网|有demo|live\s*demo|online\s*demo|hosted\s*demo)/i.test(cleanedText)) {
    filters.hasHomepageOnly = true;
  }

  // 4. Language detection (on cleaned text so "不要 Python" won't set language:Python!)
  for (const rule of LANGUAGE_RULES) {
    if (rule.pattern.test(cleanedText)) {
      filters.language = rule.value;
      break;
    }
  }

  // 5. Project age (#13)
  if (/(?:新项目|刚出来|最近新建|新诞生|brand\s*new|created\s*recently|new\s*repo)/i.test(cleanedText)) {
    filters.createdWithin = '30d';
  } else if (/(?:今年新|this\s*year|created\s*this\s*year)/i.test(cleanedText)) {
    filters.createdWithin = '365d';
  } else if (/(?:老牌|成熟稳定|多年历史|battle[- ]?tested|mature)/i.test(cleanedText)) {
    filters.createdWithin = 'mature3y';
  }

  // 6. Freshness / Updated within
  if (/(30\s*天|一个月|1个月|最近更新|刚更新|last\s*month|30\s*days|this\s*month|fresh|今月|30日|최근\s*한\s*달)/i.test(cleanedText)) {
    filters.updatedWithin = '30d';
  } else if (/(90\s*天|三个月|3个月|近期|最近还在更新|还在维护|还在更新|actively\s*maintained|active|3\s*months|90\s*days|3ヶ月|3개월)/i.test(cleanedText)) {
    filters.updatedWithin = '90d';
  } else if (/(半年|6个月|6\s*months|180\s*days)/i.test(cleanedText)) {
    filters.updatedWithin = '180d';
  } else if (/(一年|1年|今年|last\s*year|1\s*year)/i.test(cleanedText)) {
    filters.updatedWithin = '365d';
  } else if (/(不限时间|any\s*time|classic|经典)/i.test(cleanedText)) {
    filters.updatedWithin = 'any';
  }

  // 7. Stars preference
  const explicitStarsMatch = cleanedText.match(/(\d{3,5})\s*\+?\s*(?:stars?|星|★)/i);
  if (explicitStarsMatch) {
    const num = Number(explicitStarsMatch[1]);
    if (num >= 10000) filters.stars = '10000+';
    else if (num >= 5000) filters.stars = '5000+';
    else if (num >= 1000) filters.stars = '1000+';
    else if (num >= 500) filters.stars = '500+';
    else filters.stars = '100+';
  } else if (/(小众|新星|潜力|宝藏|rising|hidden\s*gem|emerging|up\s*and\s*coming|niche|注目株|떠오르는)/i.test(cleanedText)) {
    filters.stars = 'rising';
  } else if (/(爆火|超火|大厂|巨头|top\s*starred|massive|10k)/i.test(cleanedText)) {
    filters.stars = '5000+';
  } else if (/(热门|高星|流行|成熟|popular|well[- ]known|famous|人気|인기)/i.test(cleanedText)) {
    filters.stars = '1000+';
  }

  // 8. License
  if (/\bmit\b|商用友好|permissive/i.test(cleanedText)) {
    filters.license = 'mit';
  } else if (/\bapache\b/i.test(cleanedText)) {
    filters.license = 'apache-2.0';
  } else if (/\bgpl\b/i.test(cleanedText)) {
    filters.license = 'gpl-3.0';
  } else if (/\bbsd\b/i.test(cleanedText)) {
    filters.license = 'bsd-3-clause';
  }

  // 9. Sort preference
  if (/(最新更新|按更新|recently\s*updated|newest|fresh)/i.test(cleanedText)) {
    filters.sort = 'updated';
  } else if (/(最多\s*fork|most\s*forked)/i.test(cleanedText)) {
    filters.sort = 'forks';
  } else {
    filters.sort = 'stars';
  }

  // 10. Keyword extraction (skip if already populated by exact alternative match)
  if (!filters.keyword) {
    const keywordSet = new Set<string>();
    for (const concept of CONCEPT_MAP) {
      if (concept.pattern.test(cleanedText)) {
        concept.terms.forEach((term) => keywordSet.add(term));
      }
    }

    const lowerLang = filters.language.toLowerCase();
    const excludeSet = new Set(excludes);
    const asciiTokens = cleanedText
      .replace(/[^\x20-\x7E]/g, ' ')
      .split(/[^A-Za-z0-9.+#-]+/)
      .map((tok) => tok.trim().toLowerCase())
      .filter((tok) => tok.length >= 2 && !/^\d+$/.test(tok));

    for (const tok of asciiTokens) {
      if (STOPWORDS.has(tok) || excludeSet.has(tok)) continue;
      if (lowerLang && (tok === lowerLang || tok === 'ts' || tok === 'js' || tok === 'py' || tok === 'golang' || tok === 'cpp')) {
        continue;
      }
      keywordSet.add(tok);
    }

    const finalKeywords = Array.from(keywordSet).slice(0, 4);
    filters.keyword = finalKeywords.join(' ');
  }

  const query = buildGitHubSearchQuery(filters, nowMs);
  const summaryParts = [
    filters.alternativeTo ? `Alt: ${filters.alternativeTo}` : '',
    filters.keyword,
    filters.language,
    filters.platform !== 'any' ? filters.platform : '',
    excludes.length > 0 ? excludes.map((e) => `-${e}`).join(' ') : '',
  ].filter(Boolean);

  return {
    filters,
    query,
    engine: 'local',
    explanation: summaryParts.length > 0 ? summaryParts.join(' · ') : query,
  };
}

// #24 Incremental follow-up natural-language tweak merged onto currentFilters
export function applyFollowUpLocally(
  current: DiscoverFilters,
  followUp: string,
  nowMs = Date.now(),
): AiSearchPlan {
  const text = followUp.trim();
  const next: DiscoverFilters = { ...current };
  const { excludes, cleanedText } = extractNegations(text);

  if (excludes.length > 0) {
    const existingEx = next.excludeKeywords
      .split(/[\s,，]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    next.excludeKeywords = Array.from(new Set([...existingEx, ...excludes])).join(' ');
  }

  for (const rule of LANGUAGE_RULES) {
    if (rule.pattern.test(cleanedText)) {
      next.language = rule.value;
      break;
    }
  }
  if (/(?:不限语言|any\s*language|all\s*languages)/i.test(cleanedText)) {
    next.language = '';
  }

  const plat = detectPlatform(cleanedText);
  if (plat !== 'any') next.platform = plat;

  if (/(?:在线体验|有官网|有demo|live\s*demo)/i.test(cleanedText)) {
    next.hasHomepageOnly = true;
  }

  if (/(30\s*天|一个月|1个月|last\s*month|30\s*days)/i.test(cleanedText)) next.updatedWithin = '30d';
  else if (/(90\s*天|三个月|3个月|3\s*months)/i.test(cleanedText)) next.updatedWithin = '90d';
  else if (/(半年|6个月|6\s*months)/i.test(cleanedText)) next.updatedWithin = '180d';
  else if (/(一年|1年|last\s*year)/i.test(cleanedText)) next.updatedWithin = '365d';
  else if (/(不限时间|any\s*time)/i.test(cleanedText)) next.updatedWithin = 'any';

  if (/(小众|新星|潜力|rising|niche)/i.test(cleanedText)) {
    next.stars = 'rising';
    next.minStars = '';
    next.maxStars = '';
  } else if (/(高星|热门|大项目|popular|5000)/i.test(cleanedText)) {
    next.stars = '5000+';
    next.minStars = '';
    next.maxStars = '';
  } else if (/(1000\+|1000星)/i.test(cleanedText)) {
    next.stars = '1000+';
    next.minStars = '';
    next.maxStars = '';
  }

  if (/\bmit\b|商用友好/i.test(cleanedText)) next.license = 'mit';
  else if (/\bapache\b/i.test(cleanedText)) next.license = 'apache-2.0';
  else if (/\bgpl\b/i.test(cleanedText)) next.license = 'gpl-3.0';

  if (/(最新更新|按更新|recently\s*updated)/i.test(cleanedText)) next.sort = 'updated';
  else if (/(最多\s*star|most\s*stars)/i.test(cleanedText)) next.sort = 'stars';
  else if (/(最多\s*fork|most\s*forked)/i.test(cleanedText)) next.sort = 'forks';

  const query = buildGitHubSearchQuery(next, nowMs);
  return {
    filters: next,
    query,
    engine: 'local',
    explanation: `+ ${text}`,
  };
}

interface LlmFilterResponse {
  keyword?: string;
  language?: string;
  updatedWithin?: UpdatedWithinPreset;
  stars?: StarsPreset;
  license?: LicensePreset;
  sort?: SortOption;
  platform?: PlatformPreset;
  createdWithin?: CreatedWithinPreset;
  excludeKeywords?: string;
  hasHomepageOnly?: boolean;
  excludeArchived?: boolean;
  explanation?: string;
}

const VALID_UPDATED: UpdatedWithinPreset[] = ['any', '30d', '90d', '180d', '365d'];
const VALID_STARS: StarsPreset[] = ['any', '100+', '500+', '1000+', '5000+', '10000+', 'rising'];
const VALID_LICENSES: LicensePreset[] = ['any', 'mit', 'apache-2.0', 'gpl-3.0', 'bsd-3-clause'];
const VALID_SORTS: SortOption[] = ['best-match', 'stars', 'updated', 'forks'];
const VALID_PLATFORMS: PlatformPreset[] = ['any', 'macos', 'windows', 'linux', 'docker', 'web', 'android'];
const VALID_CREATED: CreatedWithinPreset[] = ['any', '7d', '30d', '365d', 'mature3y'];

function sanitizeLlmPlan(raw: LlmFilterResponse, nowMs = Date.now()): AiSearchPlan {
  const filters: DiscoverFilters = {
    ...DEFAULT_DISCOVER_FILTERS,
    keyword: typeof raw.keyword === 'string' ? raw.keyword.trim().slice(0, 120) : '',
    language: typeof raw.language === 'string' ? raw.language.trim() : '',
    updatedWithin: VALID_UPDATED.includes(raw.updatedWithin as UpdatedWithinPreset)
      ? (raw.updatedWithin as UpdatedWithinPreset)
      : '180d',
    stars: VALID_STARS.includes(raw.stars as StarsPreset)
      ? (raw.stars as StarsPreset)
      : '100+',
    license: VALID_LICENSES.includes(raw.license as LicensePreset)
      ? (raw.license as LicensePreset)
      : 'any',
    sort: VALID_SORTS.includes(raw.sort as SortOption)
      ? (raw.sort as SortOption)
      : 'stars',
    platform: VALID_PLATFORMS.includes(raw.platform as PlatformPreset)
      ? (raw.platform as PlatformPreset)
      : 'any',
    createdWithin: VALID_CREATED.includes(raw.createdWithin as CreatedWithinPreset)
      ? (raw.createdWithin as CreatedWithinPreset)
      : 'any',
    excludeKeywords: typeof raw.excludeKeywords === 'string' ? raw.excludeKeywords.trim().slice(0, 80) : '',
    hasHomepageOnly: Boolean(raw.hasHomepageOnly),
    excludeArchived: raw.excludeArchived !== false,
  };

  const query = buildGitHubSearchQuery(filters, nowMs);
  return {
    filters,
    query,
    engine: 'llm',
    explanation:
      typeof raw.explanation === 'string' && raw.explanation.trim()
        ? raw.explanation.trim()
        : query,
  };
}

const LLM_SYSTEM_PROMPT = `Convert the user's natural-language request (in any language) into concise English GitHub repository search filters.
Return ONLY valid JSON matching this schema:
{
  "keyword": "2-4 concise English GitHub search keywords (no qualifiers like stars: or language:)",
  "language": "" or one of ["TypeScript","JavaScript","Python","Go","Rust","Java","C++","C#","Swift","Kotlin","PHP","Shell"],
  "updatedWithin": one of ["any","30d","90d","180d","365d"],
  "stars": one of ["any","100+","500+","1000+","5000+","10000+","rising"],
  "license": one of ["any","mit","apache-2.0","gpl-3.0","bsd-3-clause"],
  "sort": one of ["best-match","stars","updated","forks"],
  "platform": one of ["any","macos","windows","linux","docker","web","android"],
  "createdWithin": one of ["any","7d","30d","365d","mature3y"],
  "excludeKeywords": "space-separated excluded words like electron tutorial (or empty string)",
  "hasHomepageOnly": boolean,
  "excludeArchived": true,
  "explanation": "1 short sentence in the user's language explaining what you searched for"
}`;

async function callLlmJson<T>(
  systemPrompt: string,
  userPrompt: string,
  config: AiConfig,
  jsonSchema?: Record<string, unknown>,
): Promise<T> {
  if (config.provider === 'gemini') {
    const model = config.model || DEFAULT_GEMINI_MODEL;
    const body: Record<string, unknown> = {
      model,
      system_instruction: systemPrompt,
      input: userPrompt,
      response_format: jsonSchema
        ? { type: 'text', mime_type: 'application/json', schema: jsonSchema }
        : { type: 'text', mime_type: 'application/json' },
    };
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': config.apiKey,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Gemini API ${res.status}`);
    const data = (await res.json()) as { outputs?: Array<{ text?: string }> };
    const textOut = data.outputs?.find((o) => typeof o.text === 'string')?.text;
    if (!textOut) throw new Error('Empty Gemini response');
    return JSON.parse(textOut) as T;
  }

  const baseUrl = (config.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = config.model || DEFAULT_OPENAI_MODEL;
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.2,
    }),
  });
  if (!res.ok) throw new Error(`LLM API ${res.status}`);
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('Empty LLM response');
  return JSON.parse(content) as T;
}

export async function planSearchWithAi(prompt: string): Promise<AiSearchPlan> {
  const config = getStoredAiConfig();
  if (config.provider === 'none' || !config.apiKey) {
    return parseNaturalLanguageLocally(prompt);
  }

  try {
    const raw = await callLlmJson<LlmFilterResponse>(LLM_SYSTEM_PROMPT, prompt, config);
    return sanitizeLlmPlan(raw);
  } catch (err) {
    const fallback = parseNaturalLanguageLocally(prompt);
    return {
      ...fallback,
      fallbackNotice: err instanceof Error ? err.message : 'LLM unavailable',
    };
  }
}

// #24 Incremental follow-up with BYOK LLM or instant local fallback
export async function planFollowUpWithAi(
  current: DiscoverFilters,
  followUp: string,
): Promise<AiSearchPlan> {
  const config = getStoredAiConfig();
  if (config.provider === 'none' || !config.apiKey) {
    return applyFollowUpLocally(current, followUp);
  }

  try {
    const userMsg = `Current filters JSON: ${JSON.stringify(current)}\nUser follow-up tweak: "${followUp}"\nReturn updated full filters JSON preserving unspecified fields.`;
    const raw = await callLlmJson<LlmFilterResponse>(LLM_SYSTEM_PROMPT, userMsg, config);
    return sanitizeLlmPlan(raw);
  } catch (err) {
    const fallback = applyFollowUpLocally(current, followUp);
    return {
      ...fallback,
      fallbackNotice: err instanceof Error ? err.message : 'LLM unavailable',
    };
  }
}

// #23 BYOK AI Top-10 Horizontal Comparison Summary
export async function summarizeTopResultsWithAi(
  repos: GitHubRepo[],
  locale: string,
  userGoal?: string,
): Promise<AiTopSummaryResult> {
  const config = getStoredAiConfig();
  if (config.provider === 'none' || !config.apiKey) {
    throw new Error('NO_AI_KEY');
  }

  const top10 = repos.slice(0, 10).map((r) => ({
    fullName: r.full_name,
    description: r.description ?? '',
    language: r.language ?? 'Unknown',
    stars: r.stargazers_count,
    pushedAt: r.pushed_at.slice(0, 10),
    license: r.license?.spdx_id ?? 'None',
    hasDemo: Boolean(r.homepage),
    topics: (r.topics ?? []).slice(0, 4),
  }));

  const sys = `You are a sharp open-source software advisor. Compare the given GitHub repositories and answer in locale "${locale}".
Return ONLY valid JSON:
{
  "headline": "1 concise sentence summarizing the landscape",
  "topPickFullName": "exact fullName of the single best pick from the list",
  "topPickReason": "1 concise sentence why it wins",
  "items": [
    { "fullName": "exact fullName", "summary": "1 short crisp sentence", "bestFor": "short target audience label" }
  ]
}`;

  const prompt = `${userGoal ? `User goal: ${userGoal}\n` : ''}Repositories:\n${JSON.stringify(top10)}`;
  return callLlmJson<AiTopSummaryResult>(sys, prompt, config);
}

// #30 BYOK Batch Description Translation
export async function translateDescriptionsWithAi(
  repos: Array<{ fullName: string; description: string }>,
  targetLocale: string,
): Promise<Record<string, string>> {
  const config = getStoredAiConfig();
  if (config.provider === 'none' || !config.apiKey) {
    throw new Error('NO_AI_KEY');
  }

  const sys = `Translate each GitHub repository description cleanly and naturally into locale "${targetLocale}". Keep technical terms natural.
Return ONLY a valid JSON object mapping each exact fullName to its translated string.`;
  const input = JSON.stringify(
    Object.fromEntries(repos.map((r) => [r.fullName, r.description])),
  );
  return callLlmJson<Record<string, string>>(sys, input, config);
}
