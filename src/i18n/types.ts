export type LocaleCode =
  | 'en'
  | 'zh-CN'
  | 'zh-TW'
  | 'ja'
  | 'ko'
  | 'es'
  | 'fr'
  | 'de'
  | 'pt'
  | 'ru';

export interface LocaleMeta {
  code: LocaleCode;
  nativeName: string;
}

export interface TranslationDict {
  appName: string;
  appTagline: string;
  navInspect: string;
  navDiscover: string;
  envPreviewBanner: string;
  envStagingBanner: string;
  envProductionLabel: string;
  themeLight: string;
  themeDark: string;
  themeSystem: string;
  langAuto: string;
  apiQuotaLabel: string;
  apiQuotaAuthed: string;
  tokenBtn: string;

  // Inspect Hero & Search
  inspectTitle: string;
  inspectSubtitle: string;
  inspectPlaceholder: string;
  inspectSubmit: string;
  inspectExamplesLabel: string;
  inspectInvalidUrl: string;
  inspectCachedNotice: string;
  inspectRefresh: string;
  inspectShareLink: string;
  inspectLinkCopied: string;
  inspectOpenGitHub: string;

  // Verdict
  verdictHealthyTitle: string;
  verdictCautionTitle: string;
  verdictRiskTitle: string;
  verdictReasonHealthy: string;
  verdictReasonSlowing: string;
  verdictReasonStale: string;
  verdictReasonStaleWithFork: string;
  verdictReasonArchived: string;
  verdictReasonArchivedWithFork: string;
  scoreLabel: string;
  scoreBreakdownTitle: string;

  // Signals
  signalArchivedLabel: string;
  signalArchivedDetail: string;
  signalActivityLabel: string;
  signalActivityDetail: string;
  signalReleasesLabel: string;
  signalReleasesDetail: string;
  signalReleasesNone: string;
  signalLicenseLabel: string;
  signalLicenseDetail: string;
  signalLicenseNone: string;
  signalCommunityLabel: string;
  signalCommunityDetail: string;
  signalCommitsLabel: string;
  signalCommitsDetail: string;
  signalCommitsNone: string;

  // Download Card
  downloadCardTitle: string;
  downloadDetectedPlatform: string;
  downloadRecommendedBadge: string;
  downloadPrimaryCta: string;
  downloadAllAssets: string;
  downloadHideAssets: string;
  downloadMoreForOs: string;
  downloadOtherPlatforms: string;
  downloadChecksums: string;
  downloadNoReleaseTitle: string;
  downloadNoReleaseDesc: string;
  downloadNoAssetsDesc: string;
  downloadSourceZip: string;
  downloadViewRelease: string;
  downloadPrereleaseBadge: string;
  downloadCountLabel: string;
  downloadReleaseDate: string;

  // Fork Radar
  forkCardTitle: string;
  forkCardSubtitle: string;
  forkFresherBadge: string;
  forkEmptyTitle: string;
  forkEmptyDesc: string;
  forkInspectBtn: string;
  forkCompareBtn: string;
  forkComparing: string;
  forkAheadBehind: string;
  forkEven: string;
  forkCompareError: string;
  forkUpdatedAt: string;

  // Recent Commits
  commitsTitle: string;
  commitsBotBadge: string;
  commitsEmpty: string;

  // Discover View
  discoverTitle: string;
  discoverSubtitle: string;
  discoverPresetsLabel: string;
  presetActiveTools: string;
  presetRisingGems: string;
  presetAiOpenSource: string;
  presetDesktopApps: string;
  filterKeywordLabel: string;
  filterKeywordPlaceholder: string;
  filterLanguageLabel: string;
  filterLanguageAll: string;
  filterUpdatedLabel: string;
  filterUpdatedAny: string;
  filterUpdated30d: string;
  filterUpdated90d: string;
  filterUpdated180d: string;
  filterUpdated365d: string;
  filterStarsLabel: string;
  filterStarsAny: string;
  filterStarsRising: string;
  filterLicenseLabel: string;
  filterLicenseAny: string;
  filterSortLabel: string;
  filterSortBest: string;
  filterSortStars: string;
  filterSortUpdated: string;
  filterSortForks: string;
  filterExcludeArchived: string;
  discoverSearchBtn: string;
  discoverResetBtn: string;
  discoverGeneratedQuery: string;
  discoverCopyQuery: string;
  discoverOpenOnGitHub: string;
  discoverResultsCount: string;
  discoverInspectAction: string;
  discoverNoResults: string;
  discoverPrevPage: string;
  discoverNextPage: string;
  discoverPageLabel: string;

  // Token Modal
  tokenModalTitle: string;
  tokenModalDesc: string;
  tokenModalPrivacy: string;
  tokenModalInputLabel: string;
  tokenModalPlaceholder: string;
  tokenModalCreateLink: string;
  tokenModalSave: string;
  tokenModalClear: string;
  tokenModalClose: string;
  tokenModalSaved: string;

  // Errors & Misc
  errorNotFound: string;
  errorRateLimit: string;
  errorRateLimitCta: string;
  errorGeneric: string;
  loadingInspect: string;
  loadingDiscover: string;
  footerNote: string;
  footerZeroBackend: string;

  // Phase 1: Bookmarklet
  bookmarkletTitle: string;
  bookmarkletDesc: string;
  bookmarkletButton: string;
  bookmarkletCopyCode: string;
  bookmarkletCopied: string;

  // Phase 1: History & Watchlist
  watchlistSectionTitle: string;
  watchlistEmpty: string;
  watchlistCheckUpdates: string;
  watchlistChecking: string;
  watchlistNewReleaseBadge: string;
  watchlistUpToDate: string;
  watchlistNoRelease: string;
  watchlistAddBtn: string;
  watchlistWatchingBtn: string;
  watchlistRemoveLabel: string;
  historySectionTitle: string;
  historyClearBtn: string;

  // Phase 1: Top 5 Upvoted Issues
  topIssuesTitle: string;
  topIssuesSubtitle: string;
  topIssuesLoadBtn: string;
  topIssuesLoading: string;
  topIssuesEmpty: string;
  topIssuesError: string;
  topIssuesComments: string;

  // Phase 1: AI Natural-Language Search
  aiSearchTitle: string;
  aiSearchSubtitle: string;
  aiSearchPlaceholder: string;
  aiSearchSubmit: string;
  aiSearchThinking: string;
  aiSearchEngineLocal: string;
  aiSearchEngineLlm: string;
  aiSearchUnderstood: string;
  aiSearchUpgradeHint: string;
  aiSearchConfigureBtn: string;
  aiSearchFallbackNote: string;
  aiSearchExample1: string;
  aiSearchExample2: string;
  aiSearchExample3: string;

  // Phase 1: Settings Modal AI Tab
  settingsTabGithub: string;
  settingsTabAi: string;
  aiModalDesc: string;
  aiModalProviderLabel: string;
  aiModalProviderNone: string;
  aiModalProviderGemini: string;
  aiModalProviderOpenAi: string;
  aiModalKeyLabel: string;
  aiModalModelLabel: string;
  aiModalBaseUrlLabel: string;
  aiModalGetGeminiKey: string;
  aiModalSave: string;
  aiModalClear: string;
  aiModalSaved: string;

  // Phase 2: File Explorer (ZIP & Copy for AI)
  filesTitle: string;
  filesSubtitle: string;
  filesLoadBtn: string;
  filesLoading: string;
  filesError: string;
  filesFilterPlaceholder: string;
  filesRootLabel: string;
  filesTruncatedNotice: string;
  filesSelectedSummary: string;
  filesClearSelection: string;
  filesDownloadZipBtn: string;
  filesCopyForAiBtn: string;
  filesWorkingProgress: string;
  filesZipDone: string;
  filesAiCopied: string;
  filesFolderZipTitle: string;
  filesLimitZipError: string;
  filesLimitAiError: string;
  filesNoTextFilesError: string;
  filesFetchFailed: string;
  filesEmptyDir: string;

  // Phase 2: Share Card PNG & README Badge
  shareCardBtn: string;
  shareModalTitle: string;
  shareModalDesc: string;
  shareDownloadPng: string;
  shareCopyImage: string;
  shareImageCopied: string;
  shareReadmeBadgeLabel: string;
  shareCopyBadge: string;
  shareBadgeCopied: string;
  shareStarsLabel: string;
  shareForksLabel: string;
  shareLicenseLabel: string;
  shareReleaseLabel: string;
  shareUpdatedLabel: string;
  shareNoRelease: string;
  shareNoLicense: string;

  // Discover v2 (23 features)
  discoverModeBrowse: string;
  discoverModeTrending: string;
  discoverModeAlternatives: string;
  discoverModeForYou: string;
  trendingToday: string;
  trendingWeek: string;
  trendingMonth: string;
  shelfPaidAlternatives: string;
  shelfPdfDocs: string;
  shelfAiAgents: string;
  shelfSelfHosted: string;
  shelfDesktopApps: string;
  shelfCliGems: string;
  shelfMediaTools: string;
  shelfDesignDiagrams: string;
  shelfPrivacySecurity: string;
  shelfNotesPkm: string;
  shelfDevStarters: string;
  shelfProductivity: string;
  altInputPlaceholder: string;
  altSubmitBtn: string;
  forYouBannerWithSignals: string;
  forYouBannerNoSignals: string;
  moreFiltersShow: string;
  moreFiltersHide: string;
  filterPlatformLabel: string;
  filterPlatformAny: string;
  filterHasHomepage: string;
  filterCreatedLabel: string;
  filterCreatedAny: string;
  filterCreated7d: string;
  filterCreated30d: string;
  filterCreated365d: string;
  filterCreatedMature: string;
  filterMinStarsLabel: string;
  filterMaxStarsLabel: string;
  filterExcludeLabel: string;
  filterExcludePlaceholder: string;
  filterOwnerLabel: string;
  filterOwnerPlaceholder: string;
  viewCards: string;
  viewTable: string;
  liveDemoBtn: string;
  findSimilarBtn: string;
  copyCloneBtn: string;
  cloneCopied: string;
  dismissRepoTitle: string;
  seenBadge: string;
  saveToCollectionTitle: string;
  compareCheckboxLabel: string;
  compareBarSummary: string;
  compareStartBtn: string;
  compareClearBtn: string;
  compareModalTitle: string;
  compareLoading: string;
  compareRowScore: string;
  compareRowStars: string;
  compareRowForks: string;
  compareRowUpdated: string;
  compareRowRelease: string;
  compareRowLicense: string;
  compareRowDemo: string;
  libraryBtn: string;
  libraryTabSaved: string;
  libraryTabCollections: string;
  libraryTabHidden: string;
  saveSearchBtn: string;
  saveSearchPlaceholder: string;
  saveSearchEmpty: string;
  collectionNewPlaceholder: string;
  collectionCreateBtn: string;
  collectionEmpty: string;
  collectionExportBtn: string;
  collectionImportBtn: string;
  collectionImportDone: string;
  collectionImportError: string;
  hiddenEmpty: string;
  hiddenRestoreBtn: string;
  hiddenClearAllBtn: string;
  shareFilterUrlBtn: string;
  shareFilterUrlCopied: string;
  aiFollowUpPlaceholder: string;
  aiFollowUpBtn: string;
  aiSummarizeTopBtn: string;
  aiSummarizing: string;
  aiSummaryTopPick: string;
  aiSummaryNeedKey: string;
  translateAllBtn: string;
  translatingBtn: string;
  translateSingleBtn: string;
  rescueTitle: string;
  rescueWidenDate: string;
  rescueLowerStars: string;
  rescueClearLanguage: string;
  rescueClearPlatform: string;
  rescueClearExcludes: string;
  replacementTitle: string;
  replacementSubtitle: string;
  replacementLoadBtn: string;
  replacementLoading: string;
  replacementEmpty: string;
  tableColRepo: string;
  tableColLang: string;
  tableColStars: string;
  tableColForks: string;
  tableColUpdated: string;
  tableColLicense: string;
  tableColActions: string;
}
