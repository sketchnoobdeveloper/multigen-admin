import { useState } from 'react';
import type { FormEvent } from 'react';
import type { ApiClient } from '../api';
import { errorMessage } from '../api';
import { usePagedList } from '../hooks';
import type { CreateLicenseInput, LicenseRow, LicenseType } from '../types';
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

const LICENSE_TYPES: { value: LicenseType; label: string }[] = [
  { value: 'hour', label: 'Hour' },
  { value: 'day', label: 'Day' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'lifetime', label: 'Lifetime' },
];

const DEVICE_LIMITS = [
  { value: 1, label: '1 device' },
  { value: 2, label: '2 devices' },
  { value: 3, label: '3 devices' },
  { value: -1, label: 'Unlimited devices (-1)' },
];

function licenseStatus(license: LicenseRow): { tone: 'good' | 'warn' | 'bad' | 'info'; label: string } {
  if (license.revoked_at || !license.is_active) return { tone: 'bad', label: 'Revoked' };
  if (Date.parse(license.expiration_date) <= Date.now()) return { tone: 'warn', label: 'Expired' };
  if (license.redeemed_by) return { tone: 'info', label: 'Redeemed' };
  return { tone: 'good', label: 'Active' };
}

export function LicensesSection({ api }: { api: ApiClient }) {
  const { runSensitive } = useStepUp();
  const list = usePagedList<LicenseRow>(api, '/licenses');

  const [type, setType] = useState<LicenseType>('day');
  const [devicesLimit, setDevicesLimit] = useState(1);
  const [durationDays, setDurationDays] = useState('');
  const [customExpiration, setCustomExpiration] = useState('');
  const [notes, setNotes] = useState('');
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revokingKey, setRevokingKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const createLicense = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setNotice(null);
    setActionError(null);
    setCreatedKey(null);

    const payload: CreateLicenseInput = { type, devices_limit: devicesLimit };
    if (type !== 'lifetime') {
      if (durationDays.trim() !== '') {
        const parsed = Number(durationDays);
        if (!Number.isFinite(parsed) || parsed <= 0) {
          setFormError('Duration (days) must be a number greater than 0.');
          return;
        }
        payload.duration_days = parsed;
      }
      if (customExpiration.trim() !== '') {
        const date = new Date(customExpiration);
        if (Number.isNaN(date.getTime())) {
          setFormError('Custom expiration is not a valid date/time.');
          return;
        }
        if (date.getTime() <= Date.now()) {
          setFormError('Custom expiration must be in the future.');
          return;
        }
        payload.custom_expiration = date.toISOString();
      }
    }
    if (notes.trim() !== '') payload.notes = notes.trim();

    setCreating(true);
    try {
      const result = await runSensitive((stepUpToken) =>
        api.request<{ license: LicenseRow }>('/licenses', {
          method: 'POST',
          body: payload,
          stepUpToken,
        }),
      );
      setCreatedKey(result.license.key);
      setCopied(false);
      setNotes('');
      list.reload();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const revokeLicense = async (license: LicenseRow) => {
    if (!window.confirm(`Revoke license ${license.key}? Existing redemptions will stop working.`)) {
      return;
    }
    setRevokingKey(license.key);
    setActionError(null);
    setNotice(null);
    try {
      await runSensitive((stepUpToken) =>
        api.request(`/licenses/${encodeURIComponent(license.key)}/revoke`, {
          method: 'PATCH',
          stepUpToken,
        }),
      );
      setNotice(`License ${license.key} revoked.`);
      list.reload();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setRevokingKey(null);
    }
  };

  const copyCreatedKey = async () => {
    if (!createdKey) return;
    try {
      await navigator.clipboard.writeText(createdKey);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="section" aria-labelledby="licenses-title">
      <div className="section-head">
        <div>
          <h2 id="licenses-title">Licenses</h2>
          <p className="muted">Generate and revoke signed MultiGen license keys.</p>
        </div>
        <button type="button" className="btn" onClick={list.reload}>
          Refresh
        </button>
      </div>

      <form className="form-card" onSubmit={createLicense}>
        <h3>Generate license</h3>
        <div className="form-grid">
          <label className="field">
            <span>Type</span>
            <select value={type} onChange={(event) => setType(event.target.value as LicenseType)}>
              {LICENSE_TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Device limit</span>
            <select
              value={devicesLimit}
              onChange={(event) => setDevicesLimit(Number(event.target.value))}
            >
              {DEVICE_LIMITS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Duration override (days)</span>
            <input
              type="number"
              inputMode="decimal"
              min="0.0001"
              step="any"
              value={durationDays}
              disabled={type === 'lifetime'}
              onChange={(event) => setDurationDays(event.target.value)}
              placeholder="Default for selected type"
            />
          </label>
          <label className="field">
            <span>Custom expiration (optional)</span>
            <input
              type="datetime-local"
              value={customExpiration}
              disabled={type === 'lifetime'}
              onChange={(event) => setCustomExpiration(event.target.value)}
            />
          </label>
          <label className="field field-wide">
            <span>Admin note (optional, max 500 chars)</span>
            <input
              type="text"
              maxLength={500}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Not shown to end users"
            />
          </label>
        </div>
        {type === 'lifetime' ? (
          <p className="small muted">Lifetime licenses always use 36500 days and expire at 9999-12-31.</p>
        ) : null}
        {formError ? <ErrorBanner message={formError} /> : null}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={creating}>
            {creating ? 'Generating…' : 'Generate license'}
          </button>
          <span className="small muted">Requires passkey step-up verification.</span>
        </div>
      </form>

      {createdKey ? (
        <Notice tone="success">
          <div className="created-key">
            <span>
              New license key: <code className="key-text">{createdKey}</code>
            </span>
            <button type="button" className="btn btn-small" onClick={copyCreatedKey}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </Notice>
      ) : null}
      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {actionError ? <ErrorBanner message={actionError} /> : null}
      {list.error ? <ErrorBanner message={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? <Loading /> : null}
      {!list.loading && !list.error && list.items.length === 0 ? (
        <Empty>No licenses generated yet.</Empty>
      ) : null}

      {list.items.length > 0 ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Key</th>
                <th>Status</th>
                <th>Type</th>
                <th className="num">Devices</th>
                <th>Expiration</th>
                <th>Redeemed</th>
                <th>Created</th>
                <th>Note</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.items.map((license) => {
                const status = licenseStatus(license);
                return (
                  <tr key={license.key}>
                    <td className="mono small nowrap">{license.key}</td>
                    <td>
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </td>
                    <td>{license.type}</td>
                    <td className="num">
                      {license.devices_limit === -1
                        ? `${license.devices_used}/∞`
                        : `${license.devices_used}/${license.devices_limit}`}
                    </td>
                    <td className="nowrap">
                      {formatDate(license.expiration_date)}
                      {license.custom_expiration ? (
                        <span className="small muted"> (custom)</span>
                      ) : null}
                    </td>
                    <td>
                      {license.redeemed_at ? (
                        <>
                          <span>{formatDate(license.redeemed_at)}</span>
                          {license.redeemed_by ? (
                            <div className="mono small muted">{license.redeemed_by}</div>
                          ) : null}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="nowrap">{formatDate(license.created_at)}</td>
                    <td className="message-cell">{license.admin_note ?? '—'}</td>
                    <td>
                      {license.is_active && !license.revoked_at ? (
                        <button
                          type="button"
                          className="btn btn-small btn-danger"
                          disabled={revokingKey === license.key}
                          onClick={() => revokeLicense(license)}
                        >
                          {revokingKey === license.key ? 'Revoking…' : 'Revoke'}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <Pager total={list.total} limit={list.limit} offset={list.offset} onChange={list.setOffset} />
    </section>
  );
}
