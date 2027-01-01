import { useState } from 'react';
import type { FormEvent } from 'react';
import type { ApiClient } from '../api';
import { errorMessage } from '../api';
import { usePagedList } from '../hooks';
import type { BackupMetaRow, RestoreSummary } from '../types';
import { useStepUp } from '../components/StepUp';
import {
  Empty,
  ErrorBanner,
  Loading,
  Notice,
  Pager,
  formatBytes,
  formatDate,
  shortHash,
} from '../components/ui';

function countsText(metadata: Record<string, unknown>): string {
  const counts = metadata?.counts;
  if (!counts || typeof counts !== 'object' || Array.isArray(counts)) return '—';
  return Object.entries(counts as Record<string, unknown>)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(', ');
}

export function BackupsSection({ api }: { api: ApiClient }) {
  const { runSensitive } = useStepUp();
  const list = usePagedList<BackupMetaRow>(api, '/backups');
  const [label, setLabel] = useState('');
  const [creating, setCreating] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const createBackup = async (event: FormEvent) => {
    event.preventDefault();
    setCreating(true);
    setError(null);
    setNotice(null);
    try {
      const result = await runSensitive((stepUpToken) =>
        api.request<{ backup: BackupMetaRow }>('/backups', {
          method: 'POST',
          body: { label: label.trim() },
          stepUpToken,
        }),
      );
      setLabel('');
      setNotice(
        `Backup created (${result.backup.sha256.slice(0, 16)}…, ${formatBytes(result.backup.size_bytes)}).`,
      );
      list.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const restore = async (backup: BackupMetaRow) => {
    if (
      !window.confirm(
        `Restore backup ${backup.label || backup.id}? This replaces app config, feature flags, releases and maintenance settings. Licenses are not modified.`,
      )
    ) {
      return;
    }
    setRestoringId(backup.id);
    setError(null);
    setNotice(null);
    try {
      const result = await runSensitive((stepUpToken) =>
        api.request<{ restored: boolean; summary: RestoreSummary }>(
          `/backups/${backup.id}/restore`,
          { method: 'POST', body: {}, stepUpToken },
        ),
      );
      const s = result.summary;
      setNotice(
        `Restored: ${s.app_config} config entries, ${s.engines} engines, ${s.feature_flags} feature flags, ${s.releases} releases, maintenance=${String(s.maintenance)} (${s.licenses_metadata_skipped} license metadata rows skipped).`,
      );
      list.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <section className="section" aria-labelledby="backups-title">
      <div className="section-head">
        <div>
          <h2 id="backups-title">Backups</h2>
          <p className="muted">
            Server-side snapshots of app config, engines, flags, releases and maintenance. License
            metadata is informational only and never restored.
          </p>
        </div>
        <button type="button" className="btn" onClick={list.reload}>
          Refresh
        </button>
      </div>

      {error ? <ErrorBanner message={error} /> : null}
      {notice ? <Notice tone="success">{notice}</Notice> : null}

      <form className="form-card" onSubmit={createBackup}>
        <h3>Create backup</h3>
        <div className="form-grid">
          <label className="field field-wide">
            <span>Label (optional)</span>
            <input
              type="text"
              maxLength={120}
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="e.g. before engine update"
            />
          </label>
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={creating}>
            {creating ? 'Creating…' : 'Create backup'}
          </button>
          <span className="small muted">Requires passkey step-up verification.</span>
        </div>
      </form>

      {list.error ? <ErrorBanner message={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? <Loading /> : null}
      {!list.loading && !list.error && list.items.length === 0 ? (
        <Empty>No backups stored yet.</Empty>
      ) : null}

      {list.items.length > 0 ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Label</th>
                <th>Created</th>
                <th>Size</th>
                <th>SHA-256</th>
                <th>Contents</th>
                <th>Restored</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.items.map((backup) => (
                <tr key={backup.id}>
                  <td>{backup.label || <span className="muted">(no label)</span>}</td>
                  <td className="nowrap">
                    {formatDate(backup.created_at)}
                    {backup.created_by_email ? (
                      <div className="small muted">{backup.created_by_email}</div>
                    ) : null}
                  </td>
                  <td className="num nowrap">{formatBytes(backup.size_bytes)}</td>
                  <td className="mono small" title={backup.sha256}>
                    {shortHash(backup.sha256)}
                  </td>
                  <td className="small">{countsText(backup.metadata)}</td>
                  <td className="nowrap">
                    {backup.restored_at ? (
                      <>
                        {formatDate(backup.restored_at)}
                        {backup.restored_by_email ? (
                          <div className="small muted">{backup.restored_by_email}</div>
                        ) : null}
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-small btn-danger"
                      disabled={restoringId === backup.id}
                      onClick={() => restore(backup)}
                    >
                      {restoringId === backup.id ? 'Restoring…' : 'Restore'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <Pager total={list.total} limit={list.limit} offset={list.offset} onChange={list.setOffset} />
    </section>
  );
}
