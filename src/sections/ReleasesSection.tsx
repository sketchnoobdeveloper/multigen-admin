import { useState } from 'react';
import type { FormEvent } from 'react';
import type { ApiClient } from '../api';
import { errorMessage } from '../api';
import { usePagedList } from '../hooks';
import type { ReleaseRow } from '../types';
import { useStepUp } from '../components/StepUp';
import {
  Badge,
  Empty,
  ErrorBanner,
  Loading,
  Notice,
  Pager,
  formatDate,
} from '../components/ui';

const CHANNEL_RE = /^[a-z0-9][a-z0-9._-]{0,31}$/;

export function ReleasesSection({ api }: { api: ApiClient }) {
  const { runSensitive } = useStepUp();
  const list = usePagedList<ReleaseRow>(api, '/releases');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [version, setVersion] = useState('');
  const [channel, setChannel] = useState('stable');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [published, setPublished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setVersion('');
    setChannel('stable');
    setDownloadUrl('');
    setNotes('');
    setPublished(false);
    setError(null);
  };

  const startEdit = (release: ReleaseRow) => {
    setEditingId(release.id);
    setVersion(release.version);
    setChannel(release.channel);
    setDownloadUrl(release.download_url ?? '');
    setNotes(release.notes);
    setPublished(release.published);
    setError(null);
    setNotice(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const trimmedVersion = version.trim();
    if (!trimmedVersion) {
      setError('Version is required.');
      return;
    }
    const normalizedChannel = channel.trim().toLowerCase();
    if (!CHANNEL_RE.test(normalizedChannel)) {
      setError('Channel must match ^[a-z0-9][a-z0-9._-]{0,31}$.');
      return;
    }
    const rawUrl = downloadUrl.trim();
    if (rawUrl) {
      try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol !== 'https:') {
          setError('Download URL must use https.');
          return;
        }
      } catch {
        setError('Download URL is not a valid URL.');
        return;
      }
    }
    const body = {
      version: trimmedVersion,
      channel: normalizedChannel,
      notes: notes.trim(),
      download_url: rawUrl || null,
      published,
    };

    setSaving(true);
    try {
      if (editingId) {
        await runSensitive((stepUpToken) =>
          api.request<{ release: ReleaseRow }>(`/releases/${editingId}`, {
            method: 'PATCH',
            body: { ...body, download_url: rawUrl || '' },
            stepUpToken,
          }),
        );
        setNotice(`Release ${trimmedVersion} (${normalizedChannel}) updated.`);
      } else {
        await runSensitive((stepUpToken) =>
          api.request<{ release: ReleaseRow }>('/releases', {
            method: 'POST',
            body,
            stepUpToken,
          }),
        );
        setNotice(`Release ${trimmedVersion} (${normalizedChannel}) created.`);
      }
      resetForm();
      list.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const togglePublished = async (release: ReleaseRow) => {
    setBusyId(release.id);
    setError(null);
    setNotice(null);
    try {
      await runSensitive((stepUpToken) =>
        api.request<{ release: ReleaseRow }>(`/releases/${release.id}`, {
          method: 'PATCH',
          body: { published: !release.published },
          stepUpToken,
        }),
      );
      setNotice(
        `Release ${release.version} (${release.channel}) ${release.published ? 'unpublished' : 'published'}.`,
      );
      list.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="section" aria-labelledby="releases-title">
      <div className="section-head">
        <div>
          <h2 id="releases-title">Releases</h2>
          <p className="muted">App release notes and download links surfaced to clients.</p>
        </div>
        <button type="button" className="btn" onClick={list.reload}>
          Refresh
        </button>
      </div>

      {error ? <ErrorBanner message={error} /> : null}
      {notice ? <Notice tone="success">{notice}</Notice> : null}

      <form className="form-card" onSubmit={submit}>
        <h3>{editingId ? 'Edit release' : 'Create release'}</h3>
        <div className="form-grid">
          <label className="field">
            <span>Version</span>
            <input
              type="text"
              value={version}
              maxLength={64}
              onChange={(event) => setVersion(event.target.value)}
              placeholder="e.g. 1.0.0"
              required
            />
          </label>
          <label className="field">
            <span>Channel</span>
            <input
              type="text"
              value={channel}
              maxLength={32}
              onChange={(event) => setChannel(event.target.value)}
              placeholder="stable"
            />
          </label>
          <label className="field field-wide">
            <span>Download URL (https, optional)</span>
            <input
              type="url"
              value={downloadUrl}
              maxLength={1000}
              onChange={(event) => setDownloadUrl(event.target.value)}
              placeholder="https://github.com/…/MultiGen.apk"
            />
          </label>
          <label className="field field-wide">
            <span>Release notes</span>
            <textarea
              rows={4}
              maxLength={4000}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={published}
              onChange={(event) => setPublished(event.target.checked)}
            />
            <span>Published</span>
          </label>
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create release'}
          </button>
          {editingId ? (
            <button type="button" className="btn" onClick={resetForm} disabled={saving}>
              Cancel edit
            </button>
          ) : null}
          <span className="small muted">Requires passkey step-up verification.</span>
        </div>
      </form>

      {list.error ? <ErrorBanner message={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? <Loading /> : null}
      {!list.loading && !list.error && list.items.length === 0 ? (
        <Empty>No releases created yet.</Empty>
      ) : null}

      <div className="card-list">
        {list.items.map((release) => (
          <article className="item-card" key={release.id}>
            <div className="item-head">
              <div className="item-title">
                <h3>
                  {release.version} <span className="muted small">({release.channel})</span>
                </h3>
                {release.published ? (
                  <Badge tone="good">Published</Badge>
                ) : (
                  <Badge tone="neutral">Draft</Badge>
                )}
              </div>
              <div className="button-row">
                <button
                  type="button"
                  className="btn btn-small"
                  disabled={busyId === release.id}
                  onClick={() => togglePublished(release)}
                >
                  {release.published ? 'Unpublish' : 'Publish'}
                </button>
                <button type="button" className="btn btn-small" onClick={() => startEdit(release)}>
                  Edit
                </button>
              </div>
            </div>
            {release.download_url ? (
              <p className="small">
                <a href={release.download_url} target="_blank" rel="noreferrer noopener">
                  {release.download_url}
                </a>
              </p>
            ) : null}
            {release.notes ? <pre className="notes-block">{release.notes}</pre> : null}
            <p className="small muted">
              Created {formatDate(release.created_at)}
              {release.created_by_email ? ` by ${release.created_by_email}` : ''}
              {release.published && release.published_at
                ? ` · Published ${formatDate(release.published_at)}`
                : ''}
            </p>
          </article>
        ))}
      </div>

      <Pager total={list.total} limit={list.limit} offset={list.offset} onChange={list.setOffset} />
    </section>
  );
}
