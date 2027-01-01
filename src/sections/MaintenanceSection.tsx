import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { ApiClient } from '../api';
import { errorMessage } from '../api';
import { useResource } from '../hooks';
import type { MaintenanceResponse } from '../types';
import { useStepUp } from '../components/StepUp';
import { Badge, ErrorBanner, Loading, Notice, formatDate } from '../components/ui';

export function MaintenanceSection({ api }: { api: ApiClient }) {
  const { runSensitive } = useStepUp();
  const resource = useResource<MaintenanceResponse>(api, '/maintenance');
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (resource.data) {
      setEnabled(resource.data.maintenance.enabled);
      setMessage(resource.data.maintenance.message ?? '');
    }
  }, [resource.data]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const result = await runSensitive((stepUpToken) =>
        api.request<MaintenanceResponse>('/maintenance', {
          method: 'PUT',
          body: { enabled, message },
          stepUpToken,
        }),
      );
      resource.setData(result);
      setNotice(`Maintenance mode ${result.maintenance.enabled ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const maintenance = resource.data?.maintenance;

  return (
    <section className="section" aria-labelledby="maintenance-title">
      <div className="section-head">
        <div>
          <h2 id="maintenance-title">Maintenance</h2>
          <p className="muted">Control the maintenance notice delivered to clients from app config.</p>
        </div>
        <button type="button" className="btn" onClick={resource.reload}>
          Refresh
        </button>
      </div>

      {resource.error ? <ErrorBanner message={resource.error} onRetry={resource.reload} /> : null}
      {resource.loading && !resource.data ? <Loading /> : null}
      {error ? <ErrorBanner message={error} /> : null}
      {notice ? <Notice tone="success">{notice}</Notice> : null}

      {maintenance ? (
        <form className="form-card" onSubmit={save}>
          <div className="form-status">
            <span>Current state:</span>{' '}
            {maintenance.enabled ? (
              <Badge tone="warn">Maintenance enabled</Badge>
            ) : (
              <Badge tone="good">Normal operation</Badge>
            )}
            <span className="small muted">
              Last updated {formatDate(maintenance.updated_at)}
              {maintenance.updated_by_email ? ` by ${maintenance.updated_by_email}` : ''}
            </span>
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
            />
            <span>Enable maintenance mode</span>
          </label>

          <label className="field">
            <span>Maintenance message</span>
            <textarea
              rows={4}
              maxLength={2000}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Shown to clients while maintenance mode is enabled."
            />
            <span className="small muted">{message.length}/2000 characters</span>
          </label>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save maintenance settings'}
            </button>
            <span className="small muted">Requires passkey step-up verification.</span>
          </div>
        </form>
      ) : null}
    </section>
  );
}
