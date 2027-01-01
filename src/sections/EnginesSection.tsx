import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { ApiClient } from '../api';
import { errorMessage } from '../api';
import { useResource } from '../hooks';
import type { EngineRow, EnginesResponse } from '../types';
import { useStepUp } from '../components/StepUp';
import { Badge, ErrorBanner, Loading, Notice, formatDate } from '../components/ui';

function EngineCard({
  api,
  engine,
  onSaved,
}: {
  api: ApiClient;
  engine: EngineRow;
  onSaved: (response: EnginesResponse) => void;
}) {
  const { runSensitive } = useStepUp();
  const [displayName, setDisplayName] = useState(engine.display_name);
  const [version, setVersion] = useState(engine.version ?? '');
  const [notes, setNotes] = useState(engine.notes ?? '');
  const [available, setAvailable] = useState(engine.available);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(engine.display_name);
    setVersion(engine.version ?? '');
    setNotes(engine.notes ?? '');
    setAvailable(engine.available);
  }, [engine]);

  const dirty =
    displayName !== engine.display_name ||
    version !== (engine.version ?? '') ||
    notes !== (engine.notes ?? '') ||
    available !== engine.available;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const response = await runSensitive((stepUpToken) =>
        api.request<EnginesResponse>('/engines', {
          method: 'PUT',
          body: {
            engines: [
              {
                engine: engine.engine,
                display_name: displayName.trim(),
                available,
                version: version.trim() === '' ? null : version.trim(),
                notes: notes.trim() === '' ? null : notes.trim(),
              },
            ],
          },
          stepUpToken,
        }),
      );
      onSaved(response);
      setNotice('Engine saved.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="item-card" onSubmit={save}>
      <div className="item-head">
        <div className="item-title">
          <span className="mono small muted">{engine.engine}</span>
          <h3>{engine.display_name}</h3>
          {engine.available ? (
            <Badge tone="good">Available</Badge>
          ) : (
            <Badge tone="neutral">Unavailable</Badge>
          )}
        </div>
        <button type="submit" className="btn btn-primary btn-small" disabled={!dirty || saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>

      <div className="form-grid">
        <label className="field">
          <span>Display name</span>
          <input
            type="text"
            maxLength={80}
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            required
          />
        </label>
        <label className="field">
          <span>Version</span>
          <input
            type="text"
            maxLength={120}
            value={version}
            onChange={(event) => setVersion(event.target.value)}
            placeholder="e.g. v1.2.3"
          />
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={available}
            onChange={(event) => setAvailable(event.target.checked)}
          />
          <span>Available in the app</span>
        </label>
        <label className="field field-wide">
          <span>Notes</span>
          <textarea
            rows={2}
            maxLength={500}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>
      </div>

      <p className="small muted">
        Last updated {formatDate(engine.updated_at)}
        {engine.updated_by_email ? ` by ${engine.updated_by_email}` : ''}
      </p>
      {error ? <ErrorBanner message={error} /> : null}
      {notice ? <Notice tone="success">{notice}</Notice> : null}
    </form>
  );
}

export function EnginesSection({ api }: { api: ApiClient }) {
  const resource = useResource<EnginesResponse>(api, '/engines');

  return (
    <section className="section" aria-labelledby="engines-title">
      <div className="section-head">
        <div>
          <h2 id="engines-title">Network engines</h2>
          <p className="muted">
            Availability and version metadata shown for the app&apos;s connection engines.
          </p>
        </div>
        <button type="button" className="btn" onClick={resource.reload}>
          Refresh
        </button>
      </div>

      {resource.error ? <ErrorBanner message={resource.error} onRetry={resource.reload} /> : null}
      {resource.loading && !resource.data ? <Loading /> : null}

      <div className="card-list">
        {resource.data?.items.map((engine) => (
          <EngineCard
            key={engine.engine}
            api={api}
            engine={engine}
            onSaved={(response) => resource.setData(response)}
          />
        ))}
      </div>
    </section>
  );
}
