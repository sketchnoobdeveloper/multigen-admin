import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { ApiClient } from '../api';
import { errorMessage } from '../api';
import { useResource } from '../hooks';
import type { ConfigResponse } from '../types';
import { useStepUp } from '../components/StepUp';
import { Empty, ErrorBanner, Loading, Notice, formatDate, prettyJson } from '../components/ui';

export function ConfigSection({ api }: { api: ApiClient }) {
  const { runSensitive } = useStepUp();
  const resource = useResource<ConfigResponse>(api, '/config');
  const [text, setText] = useState('{}');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (resource.data) {
      setText(prettyJson(resource.data.entries));
    }
  }, [resource.data]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      setError(`Invalid JSON: ${err instanceof Error ? err.message : String(err)}`);
      return;
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      setError('App config must be a JSON object mapping keys to values.');
      return;
    }
    const keys = Object.keys(parsed as Record<string, unknown>);
    if (!window.confirm(`Replace all app config entries with these ${keys.length} key(s)?`)) {
      return;
    }
    setSaving(true);
    try {
      const response = await runSensitive((stepUpToken) =>
        api.request<ConfigResponse>('/config', {
          method: 'PUT',
          body: { entries: parsed },
          stepUpToken,
        }),
      );
      resource.setData(response);
      setText(prettyJson(response.entries));
      setNotice(`Saved ${keys.length} config key(s).`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="section" aria-labelledby="config-title">
      <div className="section-head">
        <div>
          <h2 id="config-title">App config</h2>
          <p className="muted">Key/value configuration consumed by the Android app.</p>
        </div>
        <button type="button" className="btn" onClick={resource.reload}>
          Refresh
        </button>
      </div>

      {resource.error ? <ErrorBanner message={resource.error} onRetry={resource.reload} /> : null}
      {resource.loading && !resource.data ? <Loading /> : null}
      {error ? <ErrorBanner message={error} /> : null}
      {notice ? <Notice tone="success">{notice}</Notice> : null}

      {resource.data ? (
        <>
          <form className="form-card" onSubmit={save}>
            <label className="field">
              <span>Entries (JSON object)</span>
              <textarea
                className="code-editor"
                rows={12}
                spellCheck={false}
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
            </label>
            <p className="small muted">
              Saving replaces the entire app config table atomically. Keys omitted here are removed;
              valid keys match <code>^[A-Za-z0-9][A-Za-z0-9._-]&#123;0,63&#125;$</code> (max 100 keys).
            </p>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving…' : 'Save app config'}
              </button>
              <button
                type="button"
                className="btn"
                disabled={saving}
                onClick={() => setText(prettyJson(resource.data?.entries ?? {}))}
              >
                Reset editor
              </button>
              <span className="small muted">Requires passkey step-up verification.</span>
            </div>
          </form>

          {resource.data.items.length === 0 ? <Empty>No config entries stored.</Empty> : null}
          {resource.data.items.length > 0 ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Key</th>
                    <th>Value</th>
                    <th>Updated</th>
                    <th>Updated by</th>
                  </tr>
                </thead>
                <tbody>
                  {resource.data.items.map((item) => (
                    <tr key={item.key}>
                      <td className="mono small">{item.key}</td>
                      <td>
                        <details>
                          <summary>View</summary>
                          <pre className="json-block">{prettyJson(item.value)}</pre>
                        </details>
                      </td>
                      <td className="nowrap">{formatDate(item.updated_at)}</td>
                      <td>{item.updated_by_email ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
