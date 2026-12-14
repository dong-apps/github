# RepoPulse

> **3-Second GitHub Health Check · Smart OS-Matched Downloads · Visual Repo Finder**  
> 100% static web app hosted for free on **GitHub Pages**, with zero backend servers.

## Features

- **3-Second Health Check (`?repo=owner/repo`)**: Paste any GitHub URL to get an instant health verdict (Healthy / Caution / Risk), explainable 0–100 score breakdown, recent commit pulse (separating humans vs. bots), and shareable link.
- **Smart Direct Downloads**: Automatically detects your OS & architecture (`Windows`, `macOS`, `Linux`, `Android`) and turns complex GitHub Releases into a single primary download button, with expandable full assets & checksums.
- **Active Fork Radar**: Highlights community forks pushed more recently than an inactive or archived upstream repository, with on-demand ahead/behind diff comparison.
- **Visual Repo Finder (No Search Syntax)**: Filter GitHub repositories like an app store (language, freshness, stars, license, hide archived) and jump into any repo's 3-second health check in one click.
- **Global Auto-Language Support**: Automatically detects the visitor's browser language across 10 languages (`English`, `简体中文`, `繁體中文`, `日本語`, `한국어`, `Español`, `Français`, `Deutsch`, `Português`, `Русский`) with manual switcher.
- **Zero-Backend & Privacy-First**: Works unauthenticated for all public repos (4 API requests per check + 15-min local cache). Optional read-only Personal Access Token is stored solely in browser `localStorage` and sent directly to `api.github.com`.

## Multi-Environment Deployment on GitHub Pages

This repository uses a single `gh-pages` branch with isolated subpaths and GitHub Environments so **preview**, **staging**, and **production** run side-by-side 100% free on GitHub Pages:

| Environment | Trigger | GitHub Pages URL |
| :--- | :--- | :--- |
| **`preview`** | Pull Request to `staging` or `main` | `https://<owner>.github.io/<repo>/pr-<number>/` (auto-deleted on PR close) |
| **`staging`** | Push to `staging` branch | `https://<owner>.github.io/<repo>/staging/` |
| **`production`** | Push to `main` branch | `https://<owner>.github.io/<repo>/` |

> `preview` and `staging` builds automatically display a top environment banner with the PR/commit SHA; `production` hides the banner cleanly.

### One-Time GitHub Setup (2 Minutes)

1. **Push `main` and create `staging` branch**:
   ```bash
   git push -u origin main
   git checkout -b staging && git push -u origin staging
   git checkout main
   ```
2. **Enable GitHub Pages**:
   - Go to **Settings → Pages → Build and deployment**.
   - Set **Source** to **Deploy from a branch**.
   - Select branch **`gh-pages`** and folder **`/ (root)`**, then click **Save** (available right after the first workflow run creates `gh-pages`).
3. **(Optional) Add Environment Protection Rules**:
   - Go to **Settings → Environments**.
   - Configure `preview`, `staging`, and `production` (for example, add **Required reviewers** on `production` for manual release approval).
4. **Enable Workflow Write Permissions** (if not default):
   - Go to **Settings → Actions → General → Workflow permissions** and ensure **Read and write permissions** is enabled (workflows also explicitly declare `permissions: contents: write`).

## Local Development

```bash
npm install
npm run dev
```

Run checks locally:

```bash
npm run typecheck
npm test
npm run build
```
