import type { InspectionResult } from '../types/github';
import { formatCompactNumber, formatRelativeDate } from './formatters';

export interface ShareCardLabels {
  verdictTitle: string;
  scoreLabel: string;
  starsLabel: string;
  forksLabel: string;
  licenseLabel: string;
  releaseLabel: string;
  updatedLabel: string;
  noRelease: string;
  noLicense: string;
}

export function buildShareUrl(fullName: string, currentHref: string): string {
  const url = new URL(currentHref);
  url.search = '';
  url.hash = '';
  url.searchParams.set('repo', fullName);
  return url.toString();
}

export function buildReadmeBadgeMarkdown(
  result: InspectionResult,
  shareUrl: string,
): string {
  const score = result.health.score;
  const color =
    result.health.verdict === 'healthy'
      ? '2ea44f'
      : result.health.verdict === 'caution'
        ? 'd29922'
        : 'cf222e';
  const badgeUrl = `https://img.shields.io/badge/RepoPulse-${score}%2F100-${color}?style=flat-square&logo=github`;
  return `[![RepoPulse Health](${badgeUrl})](${shareUrl})`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines) {
    let last = lines[maxLines - 1];
    while (ctx.measureText(`${last}…`).width > maxWidth && last.length > 4) {
      last = last.slice(0, -1);
    }
    if (words.join(' ').length > lines.join(' ').length) {
      lines[maxLines - 1] = `${last}…`;
    }
  }
  return lines;
}

export async function renderHealthCardPng(
  result: InspectionResult,
  labels: ShareCardLabels,
  locale: string,
  shareUrl: string,
): Promise<{ blob: Blob; dataUrl: string }> {
  const W = 1200;
  const H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const accent =
    result.health.verdict === 'healthy'
      ? '#3fb950'
      : result.health.verdict === 'caution'
        ? '#d29922'
        : '#f85149';
  const accentSoft =
    result.health.verdict === 'healthy'
      ? 'rgba(63, 185, 80, 0.16)'
      : result.health.verdict === 'caution'
        ? 'rgba(210, 153, 34, 0.16)'
        : 'rgba(248, 81, 73, 0.16)';

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#0d1117');
  grad.addColorStop(1, '#161b22');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative glow
  const glow = ctx.createRadialGradient(990, 150, 20, 990, 150, 340);
  glow.addColorStop(0, accentSoft);
  glow.addColorStop(1, 'rgba(13, 17, 23, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Outer card frame
  drawRoundedRect(ctx, 40, 36, W - 80, H - 72, 24);
  ctx.fillStyle = '#161b22';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#30363d';
  ctx.stroke();

  // Brand header
  drawRoundedRect(ctx, 84, 76, 44, 44, 12);
  ctx.fillStyle = '#0d1117';
  ctx.fill();
  ctx.strokeStyle = '#30363d';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Pulse line icon inside logo box
  ctx.beginPath();
  ctx.moveTo(92, 99);
  ctx.lineTo(99, 99);
  ctx.lineTo(104, 86);
  ctx.lineTo(110, 110);
  ctx.lineTo(115, 95);
  ctx.lineTo(120, 99);
  ctx.strokeStyle = '#3fb950';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.fillStyle = '#e6edf3';
  ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText('RepoPulse', 144, 106);

  // Verdict badge pill
  ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const verdictWidth = ctx.measureText(labels.verdictTitle).width + 44;
  drawRoundedRect(ctx, 84, 144, Math.min(verdictWidth, 720), 40, 20);
  ctx.fillStyle = accentSoft;
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillText(labels.verdictTitle, 106, 170);

  // Repo full name
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 42px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  let repoTitle = result.repo.full_name;
  while (ctx.measureText(repoTitle).width > 740 && repoTitle.length > 8) {
    repoTitle = `${repoTitle.slice(0, -2)}…`;
  }
  ctx.fillText(repoTitle, 84, 248);

  // Description (up to 2 lines)
  ctx.fillStyle = '#9198a1';
  ctx.font = '400 22px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const descLines = wrapText(ctx, result.repo.description || '—', 740, 2);
  descLines.forEach((line, i) => {
    ctx.fillText(line, 84, 294 + i * 32);
  });

  // Circular Health Score Gauge on top right
  const cx = 1005;
  const cy = 200;
  const radius = 84;

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#21262d';
  ctx.lineWidth = 16;
  ctx.stroke();

  const startAngle = -Math.PI / 2;
  const endAngle = startAngle + (Math.PI * 2 * result.health.score) / 100;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAngle, endAngle);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '800 50px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(String(result.health.score), cx, cy + 12);
  ctx.fillStyle = '#9198a1';
  ctx.font = '600 16px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(`${labels.scoreLabel} / 100`, cx, cy + 40);
  ctx.textAlign = 'left';

  // 4 Stats Tiles
  const stats = [
    {
      label: labels.starsLabel,
      value: formatCompactNumber(result.repo.stargazers_count, locale),
      color: '#e3b341',
    },
    {
      label: labels.forksLabel,
      value: formatCompactNumber(result.repo.forks_count, locale),
      color: '#a371f7',
    },
    {
      label: labels.releaseLabel,
      value: result.latestRelease?.tag_name || labels.noRelease,
      color: '#4493f8',
    },
    {
      label: labels.licenseLabel,
      value:
        result.repo.license?.spdx_id && result.repo.license.spdx_id !== 'NOASSERTION'
          ? result.repo.license.spdx_id
          : labels.noLicense,
      color: '#3fb950',
    },
  ];

  const tileW = 242;
  const tileGap = 20;
  const tileY = 392;
  stats.forEach((stat, idx) => {
    const x = 84 + idx * (tileW + tileGap);
    drawRoundedRect(ctx, x, tileY, tileW, 110, 16);
    ctx.fillStyle = '#0d1117';
    ctx.fill();
    ctx.strokeStyle = '#30363d';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#7d8590';
    ctx.font = '600 16px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(stat.label, x + 22, tileY + 38);

    ctx.fillStyle = stat.color;
    ctx.font = '700 28px ui-monospace, SFMono-Regular, Menlo, monospace';
    let val = stat.value;
    while (ctx.measureText(val).width > tileW - 44 && val.length > 4) {
      val = `${val.slice(0, -2)}…`;
    }
    ctx.fillText(val, x + 22, tileY + 82);
  });

  // Footer
  ctx.fillStyle = '#7d8590';
  ctx.font = '500 17px ui-monospace, SFMono-Regular, Menlo, monospace';
  const displayUrl = shareUrl.replace(/^https?:\/\//, '');
  ctx.fillText(displayUrl, 84, 554);

  ctx.textAlign = 'right';
  ctx.fillText(
    `${labels.updatedLabel}: ${formatRelativeDate(result.repo.pushed_at, locale)}`,
    W - 84,
    554,
  );
  ctx.textAlign = 'left';

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to export PNG'));
    }, 'image/png');
  });

  return { blob, dataUrl };
}
