import { useState } from 'react';
import type { FormEvent } from 'react';
import type { ApiClient } from '../api';
import { errorMessage } from '../api';
import { usePagedList } from '../hooks';
import type { FeatureFlagRow } from '../types';
import { useStepUp } from '../components/StepUp';
import {
  Badge,
  Empty,
  ErrorBanner,
  Loading,
  Notice,
  Pager,
  formatDate,
  prettyJson,
} from '../components/ui';

const FLAG_KEY_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;

export function FlagsSection({ api }: { api: ApiClient }) {
  const { runSensitive } = useStepUp();
  const list = usePagedList<FeatureFlagRow>(api, '/flags');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [configText, setConfigText] = useState('{}');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setKey('');
    setName('');
    setDescription('');
    setEnabled(false);
    setConfigText('{}');
    setError(null);
  };

  const startEdit = (flag: FeatureFlagRow) => {
    setEditingId(flag.id);
    setKey(flag.key);
    setName(flag.name);
    setDescription(flag.description);
    setEnabled(flag.enabled);
    setConfigText(prettyJson(flag.config ?? {}));
    setError(null);
    setNotice(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const trimmedKey = key.trim();
    if (!FLAG_KEY_RE.test(trimmedKey)) {
      setError('Flag key must be 2–64 characters: letters, digits, dot, underscore or hyphen, starting with a letter or digit.');
      return;
    }
    let config: unknown;
    try {
      config = configText.trim() === '' ? {} : JSON.parse(configText);
    } catch (err) {
      setError(`Invalid config JSON: ${err instanceof Error ? err.message : String(err)}`);
      return;
    }
    const trimmedName = name.trim();
    if (editingId && trimmedName.length === 0) {
      setError('Name is required when editing a flag.');
      return;
    }
    const body: Record<string, unknown> = {
      key: trimmedKey,
      name: trimmedName || trimmedKey,
      description: description.trim(),
      enabled,
      config,
    };

    setSaving(true);
    try {
      if (editingId) {
        await runSensitive((stepUpToken) =>
          api.request<{ flag: FeatureFlagRow }>(`/flags/${editingId}`, {
            method: 'PATCH',
            body,
            stepUpToken,
          }),
        );
        setNotice(`Feature flag "${trimmedKey}" updated.`);
      } else {
        await runSensitive((stepUpToken) =>
          api.request<{ flag: FeatureFlagRow }>('/flags', {
            method: 'POST',
            body,
            stepUpToken,
          }),
        );
        setNotice(`Feature flag "${trimmedKey}" created.`);
      }
      resetForm();
      list.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleEnabled = async (flag: FeatureFlagRow) => {
    setBusyId(flag.id);
    setError(null);
    setNotice(null);
    try {
      await runSensitive((stepUpToken) =>
        api.request<{ flag: FeatureFlagRow }>(`/flags/${flag.id}`, {
          method: 'PATCH',
          body: { enabled: !flag.enabled },
          stepUpToken,
        }),
      );
      setNotice(`Feature flag "${flag.key}" ${flag.enabled ? 'disabled' : 'enabled'}.`);
      list.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (flag: FeatureFlagRow) => {
    if (!window.confirm(`Delete feature flag "${flag.key}"? This cannot be undone.`)) return;
    setBusyId(flag.id);
    setError(null);
    setNotice(null);
    try {
      await runSensitive((stepUpToken) =>
        api.request(`/flags/${flag.id}`, { method: 'DELETE', stepUpToken }),
      );
      if (editingId === flag.id) resetForm();
      setNotice(`Feature flag "${flag.key}" deleted.`);
      list.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="section" aria-labelledby="flags-title">
      <div className="section-head">
        <div>
          <h2 id="flags-title">Feature flags</h2>
          <p className="muted">Control optional app features and rollout configuration.</p>
        </div>
        <button type="button" className="btn" onClick={list.reload}>
          Refresh
        </button>
      </div>

      {error ? <ErrorBanner message={error} /> : null}
      {notice ? <Notice tone="success">{notice}</Notice> : null}

      <form className="form-card" onSubmit={submit}>
        <h3>{editingId ? 'Edit feature flag' : 'Create feature flag'}</h3>
        <div className="form-grid">
          <label className="field">
            <span>Key</span>
            <input
              type="text"
              value={key}
              maxLength={64}
              onChange={(event) => setKey(event.target.value)}
              placeholder="e.g. new_engine_ui"
              required
            />
          </label>
          <label className="field">
            <span>Name</span>
            <input
              type="text"
              value={name}
              maxLength={120}
              onChange={(event) => setName(event.target.value)}
              placeholder="Human-readable name"
            />
          </label>
          <label className="field field-wide">
            <span>Description</span>
            <input
              type="text"
              value={description}
              maxLength={500}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <label className="field field-wide">
            <span>Config (JSON)</span>
            <textarea
              className="code-editor"
              rows={4}
              spellCheck={false}
              value={configText}
              onChange={(event) => setConfigText(event.target.value)}
            />
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
            />
            <span>Enabled</span>
          </label>
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create flag'}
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
        <Empty>No feature flags defined yet.</Empty>
      ) : null}

      <div className="card-list">
        {list.items.map((flag) => (
          <article className="item-card" key={flag.id}>
            <div className="item-head">
              <div className="item-title">
                <h3>{flag.name}</h3>
                <span className="mono small muted">{flag.key}</span>
                {flag.enabled ? (
                  <Badge tone="good">Enabled</Badge>
                ) : (
                  <Badge tone="neutral">Disabled</Badge>
                )}
              </div>
              <div className="button-row">
                <button
                  type="button"
                  className="btn btn-small"
                  disabled={busyId === flag.id}
                  onClick={() => toggleEnabled(flag)}
                >
                  {flag.enabled ? 'Disable' : 'Enable'}
                </button>
                <button type="button" className="btn btn-small" onClick={() => startEdit(flag)}>
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-small btn-danger"
                  disabled={busyId === flag.id}
                  onClick={() => remove(flag)}
                >
                  Delete
                </button>
              </div>
            </div>
            {flag.description ? <p>{flag.description}</p> : null}
            <details>
              <summary>Config</summary>
              <pre className="json-block">{prettyJson(flag.config)}</pre>
            </details>
            <p className="small muted">
              Updated {formatDate(flag.updated_at)}
              {flag.updated_by_email ? ` by ${flag.updated_by_email}` : ''}
            </p>
          </article>
        ))}
      </div>

      <Pager total={list.total} limit={list.limit} offset={list.offset} onChange={list.setOffset} />
    </section>
  );
}
