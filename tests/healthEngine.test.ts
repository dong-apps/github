import { describe, expect, it } from 'vitest';
import { parseRepoInput } from '../src/lib/githubApi';
import { evaluateRepoHealth, isBotCommit } from '../src/lib/healthEngine';
import type { GitHubCommit, GitHubFork, GitHubRelease, GitHubRepo } from '../src/types/github';

const NOW = Date.parse('2026-12-14T00:00:00Z');

function makeRepo(overrides: Partial<GitHubRepo> = {}): GitHubRepo {
  return {
    id: 1,
    name: 'demo',
    full_name: 'acme/demo',
    owner: { login: 'acme', avatar_url: '', html_url: '', type: 'Organization' },
    html_url: 'https://github.com/acme/demo',
    description: 'Demo repo',
    fork: false,
    archived: false,
    disabled: false,
    homepage: null,
    language: 'TypeScript',
    stargazers_count: 2500,
    forks_count: 300,
    open_issues_count: 15,
    watchers_count: 2500,
    size: 1000,
    default_branch: 'main',
    license: { key: 'mit', name: 'MIT License', spdx_id: 'MIT' },
    created_at: '2022-01-01T00:00:00Z',
    updated_at: '2026-12-10T00:00:00Z',
    pushed_at: '2026-12-10T00:00:00Z',
    ...overrides,
  };
}

function makeCommit(login: string, isBot = false): GitHubCommit {
  return {
    sha: 'abc1234567',
    html_url: 'https://github.com/acme/demo/commit/abc1234567',
    commit: {
      message: 'feat: improve performance',
      author: { name: login, date: '2026-12-10T00:00:00Z' },
    },
    author: { login, type: isBot ? 'Bot' : 'User', avatar_url: '' },
  };
}

describe('parseRepoInput', () => {
  it('parses owner/repo, full URLs, sub-pages, and .git URLs', () => {
    expect(parseRepoInput('cli/cli')).toEqual({ owner: 'cli', repo: 'cli' });
    expect(parseRepoInput('https://github.com/yt-dlp/yt-dlp/releases')).toEqual({
      owner: 'yt-dlp',
      repo: 'yt-dlp',
    });
    expect(parseRepoInput('github.com/facebook/react.git')).toEqual({
      owner: 'facebook',
      repo: 'react',
    });
    expect(parseRepoInput('git@github.com:vuejs/core.git')).toEqual({
      owner: 'vuejs',
      repo: 'core',
    });
  });

  it('rejects invalid or reserved GitHub pages', () => {
    expect(parseRepoInput('')).toBeNull();
    expect(parseRepoInput('just-one-word')).toBeNull();
    expect(parseRepoInput('https://github.com/settings/tokens')).toBeNull();
  });
});

describe('evaluateRepoHealth', () => {
  it('marks an active, licensed, released repository as healthy', () => {
    const repo = makeRepo();
    const release: GitHubRelease = {
      id: 10,
      tag_name: 'v2.4.0',
      name: 'v2.4.0',
      body: 'Notes',
      draft: false,
      prerelease: false,
      html_url: 'https://github.com/acme/demo/releases/tag/v2.4.0',
      published_at: '2026-11-20T00:00:00Z',
      assets: [],
    };
    const commits = [makeCommit('alice'), makeCommit('bob'), makeCommit('dependabot[bot]', true)];

    const report = evaluateRepoHealth(repo, release, commits, [], NOW);
    expect(report.verdict).toBe('healthy');
    expect(report.score).toBeGreaterThanOrEqual(85);
    expect(report.humanCommitsCount).toBe(2);
    expect(isBotCommit(commits[2])).toBe(true);
  });

  it('flags archived repositories and surfaces fresher community forks', () => {
    const repo = makeRepo({ archived: true, pushed_at: '2024-01-01T00:00:00Z' });
    const forks: GitHubFork[] = [
      {
        id: 2,
        full_name: 'community/demo-next',
        html_url: 'https://github.com/community/demo-next',
        owner: { login: 'community', avatar_url: '', html_url: '', type: 'User' },
        description: 'Maintained fork',
        stargazers_count: 120,
        forks_count: 10,
        open_issues_count: 3,
        archived: false,
        default_branch: 'main',
        pushed_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
    ];

    const report = evaluateRepoHealth(repo, null, [], forks, NOW);
    expect(report.verdict).toBe('risk');
    expect(report.verdictReason).toBe('archived_with_fork');
    expect(report.score).toBeLessThanOrEqual(20);
    expect(report.fresherForksCount).toBe(1);
    expect(report.activeForks[0].fork.full_name).toBe('community/demo-next');
  });
});
