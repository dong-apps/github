import { GitBranch, GitPullRequest } from 'lucide-react';
import { useI18n } from '../i18n';

export function EnvironmentBanner() {
  const { t } = useI18n();
  const appEnv = (import.meta.env.VITE_APP_ENV as string | undefined)?.toLowerCase() ?? 'production';
  const prNumber = (import.meta.env.VITE_PR_NUMBER as string | undefined) ?? '';
  const commitSha = ((import.meta.env.VITE_COMMIT_SHA as string | undefined) ?? 'local').slice(0, 7);

  if (appEnv !== 'preview' && appEnv !== 'staging') {
    return null;
  }

  const isPreview = appEnv === 'preview';

  return (
    <div
      className="w-full px-4 py-1.5 text-xs font-medium flex items-center justify-center gap-2 border-b"
      style={{
        backgroundColor: isPreview ? 'var(--accent-purple-bg)' : 'var(--accent-amber-bg)',
        color: isPreview ? 'var(--accent-purple)' : 'var(--accent-amber)',
        borderColor: 'var(--border-default)',
      }}
    >
      {isPreview ? <GitPullRequest className="w-3.5 h-3.5 shrink-0" /> : <GitBranch className="w-3.5 h-3.5 shrink-0" />}
      <span className="mono">
        {isPreview
          ? t('envPreviewBanner', { pr: prNumber || '?', sha: commitSha })
          : t('envStagingBanner', { sha: commitSha })}
      </span>
    </div>
  );
}
