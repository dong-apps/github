#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) {
        args[key] = 'true';
      } else {
        args[key] = next;
        i += 1;
      }
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const mode = args.mode || 'publish';
const rawSubpath = (args.subpath ?? '').replace(/^\/+|\/+$/g, '');
const subpath = rawSubpath === 'root' ? '' : rawSubpath;
const distDir = path.resolve(args.dist || 'dist');
const worktreeDir = path.resolve(args.worktree || 'gh-pages-site');

if (!fs.existsSync(worktreeDir)) {
  console.error(`Worktree directory does not exist: ${worktreeDir}`);
  process.exit(1);
}

// Always keep .nojekyll at gh-pages root so assets starting with _ are served
fs.writeFileSync(path.join(worktreeDir, '.nojekyll'), '');

const PRESERVED_ROOT_ENTRIES = new Set(['.git', '.nojekyll', 'staging']);
const isPreviewDir = (name) => /^pr-\d+$/.test(name);

if (mode === 'delete') {
  if (!isPreviewDir(subpath)) {
    console.error(`Refusing to delete non-preview subpath: "${subpath}"`);
    process.exit(1);
  }
  const target = path.join(worktreeDir, subpath);
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
    console.log(`Removed preview directory: ${subpath}`);
  } else {
    console.log(`Preview directory already absent: ${subpath}`);
  }
  process.exit(0);
}

if (!fs.existsSync(distDir)) {
  console.error(`Build dist directory does not exist: ${distDir}`);
  process.exit(1);
}

if (subpath === '') {
  // Production deploy to root: preserve .git, .nojekyll, staging/, and pr-*/
  for (const entry of fs.readdirSync(worktreeDir)) {
    if (PRESERVED_ROOT_ENTRIES.has(entry) || isPreviewDir(entry)) {
      continue;
    }
    fs.rmSync(path.join(worktreeDir, entry), { recursive: true, force: true });
  }
  fs.cpSync(distDir, worktreeDir, { recursive: true, force: true });
  console.log('Published production build to gh-pages root (preserved staging/ and pr-*/).');
} else {
  if (subpath !== 'staging' && !isPreviewDir(subpath)) {
    console.error(`Invalid subpath "${subpath}". Allowed: "", "staging", or "pr-<number>".`);
    process.exit(1);
  }
  const target = path.join(worktreeDir, subpath);
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target, { recursive: true });
  fs.cpSync(distDir, target, { recursive: true, force: true });
  console.log(`Published build to gh-pages/${subpath}/`);
}
