import type {
  AiConfig,
  AiSearchPlan,
  DiscoverFilters,
  LicensePreset,
  SortOption,
  StarsPreset,
  UpdatedWithinPreset,
} from '../types/github';
import { buildGitHubSearchQuery, DEFAULT_DISCOVER_FILTERS } from './searchQuery';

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

// High-signal concept dictionary so non-English everyday phrases find top global GitHub repos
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
  { pattern: /聊天机器人|大模型|智能体|ai助手|agent/i, terms: ['ai', 'agent'] },
  { pattern: /压缩|解压|图片压缩/i, terms: ['compress'] },
  { pattern: /监控|仪表盘|面板/i, terms: ['monitoring', 'dashboard'] },
  { pattern: /邮件|邮箱/i, terms: ['email'] },
  { pattern: /浏览器/i, terms: ['browser'] },
  { pattern: /编辑器|代码编辑器/i, terms: ['editor'] },
  { pattern: /文件管理|资源管理器/i, terms: ['file manager'] },
  { pattern: /\bmac(?:os)?\b|苹果电脑/i, terms: ['macos'] },
  { pattern: /\bwindows\b|\bwin\b/i, terms: ['windows'] },
  { pattern: /\blinux\b/i, terms: ['linux'] },
  { pattern: /\bandroid\b|安卓/i, terms: ['android'] },
  { pattern: /\bios\b|iphone/i, terms: ['ios'] },
  { pattern: /\bself[- ]?hosted\b|私有部署|自建/i, terms: ['self-hosted'] },
  { pattern: /\bdocker\b/i, terms: ['docker'] },
];

const STOPWORDS = new Set([
  'a', 'an', 'the', 'for', 'with', 'that', 'this', 'and', 'or', 'to', 'of', 'in', 'on',
  'is', 'are', 'be', 'find', 'me', 'want', 'need', 'looking', 'search', 'repo', 'repos',
  'repository', 'repositories', 'github', 'project', 'projects', 'open', 'source',
  'opensource', 'free', 'good', 'best', 'great', 'nice', 'simple', 'fast', 'modern',
  'written', 'using', 'based', 'active', 'actively', 'maintained', 'updated', 'recently',
  'popular', 'trending', 'rising', 'stars', 'star', 'license', 'mit', 'apache', 'gpl',
  'bsd', 'tool', 'tools', 'app', 'apps', 'software', 'can', 'use', 'runs', 'works',
  'last', 'month', 'months', 'year', 'days', 'new', 'latest',
]);

export function parseNaturalLanguageLocally(
  prompt: string,
  nowMs = Date.now(),
): AiSearchPlan {
  const text = prompt.trim();
  const filters: DiscoverFilters = {
    ...DEFAULT_DISCOVER_FILTERS,
    keyword: '',
    updatedWithin: '180d',
    stars: '100+',
    excludeArchived: true,
    sort: 'stars',
  };

  // 1. Language detection
  for (const rule of LANGUAGE_RULES) {
    if (rule.pattern.test(text)) {
      filters.language = rule.value;
      break;
    }
  }

  // 2. Freshness / Updated within
  if (/(30\s*天|一个月|1个月|最近更新|刚更新|last\s*month|30\s*days|this\s*month|fresh|今月|30日|최근\s*한\s*달)/i.test(text)) {
    filters.updatedWithin = '30d';
  } else if (/(90\s*天|三个月|3个月|近期|最近还在更新|还在维护|还在更新|actively\s*maintained|active|3\s*months|90\s*days|3ヶ月|3개월)/i.test(text)) {
    filters.updatedWithin = '90d';
  } else if (/(半年|6个月|6\s*months|180\s*days)/i.test(text)) {
    filters.updatedWithin = '180d';
  } else if (/(一年|1年|今年|last\s*year|1\s*year)/i.test(text)) {
    filters.updatedWithin = '365d';
  } else if (/(不限时间|any\s*time|classic|经典)/i.test(text)) {
    filters.updatedWithin = 'any';
  }

  // 3. Stars preference
  const explicitStarsMatch = text.match(/(\d{3,5})\s*\+?\s*(?:stars?|星|★)/i);
  if (explicitStarsMatch) {
    const num = Number(explicitStarsMatch[1]);
    if (num >= 10000) filters.stars = '10000+';
    else if (num >= 5000) filters.stars = '5000+';
    else if (num >= 1000) filters.stars = '1000+';
    else if (num >= 500) filters.stars = '500+';
    else filters.stars = '100+';
  } else if (/(小众|新星|潜力|宝藏|rising|hidden\s*gem|emerging|up\s*and\s*coming|注目株|떠오르는)/i.test(text)) {
    filters.stars = 'rising';
  } else if (/(爆火|超火|大厂|巨头|top\s*starred|massive|10k)/i.test(text)) {
    filters.stars = '5000+';
  } else if (/(热门|高星|流行|成熟|popular|well[- ]known|famous|人気|인기)/i.test(text)) {
    filters.stars = '1000+';
  }

  // 4. License
  if (/\bmit\b|商用友好|permissive/i.test(text)) {
    filters.license = 'mit';
  } else if (/\bapache\b/i.test(text)) {
    filters.license = 'apache-2.0';
  } else if (/\bgpl\b/i.test(text)) {
    filters.license = 'gpl-3.0';
  } else if (/\bbsd\b/i.test(text)) {
    filters.license = 'bsd-3-clause';
  }

  // 5. Sort preference
  if (/(最新更新|按更新|recently\s*updated|newest|fresh)/i.test(text)) {
    filters.sort = 'updated';
  } else if (/(最多\s*fork|most\s*forked)/i.test(text)) {
    filters.sort = 'forks';
  } else {
    filters.sort = 'stars';
  }

  // 6. Keyword extraction: mapped concepts + clean Latin tech tokens
  const keywordSet = new Set<string>();
  for (const concept of CONCEPT_MAP) {
    if (concept.pattern.test(text)) {
      concept.terms.forEach((term) => keywordSet.add(term));
    }
  }

  // Extract remaining meaningful ASCII words (excluding language names & stopwords)
  const lowerLang = filters.language.toLowerCase();
  const asciiTokens = text
    .replace(/[^\x20-\x7E]/g, ' ')
    .split(/[^A-Za-z0-9.+#-]+/)
    .map((tok) => tok.trim().toLowerCase())
    .filter((tok) => tok.length >= 2 && !/^\d+$/.test(tok));

  for (const tok of asciiTokens) {
    if (STOPWORDS.has(tok)) continue;
    if (lowerLang && (tok === lowerLang || tok === 'ts' || tok === 'js' || tok === 'py' || tok === 'golang' || tok === 'cpp')) {
      continue;
    }
    if (tok === 'macos' || tok === 'windows' || tok === 'linux' || tok === 'android' || tok === 'ios') {
      keywordSet.add(tok);
      continue;
    }
    keywordSet.add(tok);
  }

  const finalKeywords = Array.from(keywordSet).slice(0, 4);
  filters.keyword = finalKeywords.join(' ');

  const query = buildGitHubSearchQuery(filters, nowMs);
  return {
    filters,
    query,
    engine: 'local',
    explanation: finalKeywords.length > 0 ? finalKeywords.join(' · ') : query,
  };
}

interface LlmFilterResponse {
  keyword?: string;
  language?: string;
  updatedWithin?: UpdatedWithinPreset;
  stars?: StarsPreset;
  license?: LicensePreset;
  sort?: SortOption;
  excludeArchived?: boolean;
  explanation?: string;
}

const VALID_UPDATED: UpdatedWithinPreset[] = ['any', '30d', '90d', '180d', '365d'];
const VALID_STARS: StarsPreset[] = ['any', '100+', '500+', '1000+', '5000+', '10000+', 'rising'];
const VALID_LICENSES: LicensePreset[] = ['any', 'mit', 'apache-2.0', 'gpl-3.0', 'bsd-3-clause'];
const VALID_SORTS: SortOption[] = ['best-match', 'stars', 'updated', 'forks'];

function sanitizeLlmPlan(raw: LlmFilterResponse, nowMs = Date.now()): AiSearchPlan {
  const filters: DiscoverFilters = {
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
  "excludeArchived": true,
  "explanation": "1 short sentence in the user's language explaining what you searched for"
}`;

async function callGeminiInteractions(prompt: string, config: AiConfig): Promise<LlmFilterResponse> {
  const model = config.model || DEFAULT_GEMINI_MODEL;
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-goog-api-key': config.apiKey,
    },
    body: JSON.stringify({
      model,
      system_instruction: LLM_SYSTEM_PROMPT,
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            keyword: { type: 'string' },
            language: { type: 'string' },
            updatedWithin: { type: 'string', enum: VALID_UPDATED },
            stars: { type: 'string', enum: VALID_STARS },
            license: { type: 'string', enum: VALID_LICENSES },
            sort: { type: 'string', enum: VALID_SORTS },
            excludeArchived: { type: 'boolean' },
            explanation: { type: 'string' },
          },
          required: ['keyword', 'language', 'updatedWithin', 'stars', 'license', 'sort', 'excludeArchived', 'explanation'],
        },
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini API ${res.status}`);
  }

  const data = (await res.json()) as {
    outputs?: Array<{ type?: string; text?: string }>;
  };
  const textOut = data.outputs?.find((o) => typeof o.text === 'string')?.text;
  if (!textOut) throw new Error('Empty Gemini response');
  return JSON.parse(textOut) as LlmFilterResponse;
}

async function callOpenAiCompatible(prompt: string, config: AiConfig): Promise<LlmFilterResponse> {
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
        { role: 'system', content: LLM_SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      temperature: 0.2,
    }),
  });

  if (!res.ok) {
    throw new Error(`LLM API ${res.status}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('Empty LLM response');
  return JSON.parse(content) as LlmFilterResponse;
}

export async function planSearchWithAi(prompt: string): Promise<AiSearchPlan> {
  const config = getStoredAiConfig();
  if (config.provider === 'none' || !config.apiKey) {
    return parseNaturalLanguageLocally(prompt);
  }

  try {
    const raw =
      config.provider === 'gemini'
        ? await callGeminiInteractions(prompt, config)
        : await callOpenAiCompatible(prompt, config);
    return sanitizeLlmPlan(raw);
  } catch (err) {
    const fallback = parseNaturalLanguageLocally(prompt);
    return {
      ...fallback,
      fallbackNotice: err instanceof Error ? err.message : 'LLM unavailable',
    };
  }
}
