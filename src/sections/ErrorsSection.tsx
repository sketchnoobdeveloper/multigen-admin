import { useState } from 'react';
import type { ApiClient } from '../api';
import { errorMessage } from '../api';
import { usePagedList } from '../hooks';
import type { ErrorReportRow } from '../types';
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

function severityTone(severity: string): 'neutral' | 'good' | 'warn' | 'bad' | 'info' {
  switch (severity.toLowerCase()) {
    case 'critical':
    case 'fatal':
    case 'high':
    case 'error':
      return 'bad';
    case 'medium':
    case 'warning':
    case 'warn':
      return 'warn';
    case 'low':
    case 'info':
      return 'info';
    default:
      return 'neutral';
  }
}

export function ErrorsSection({ api }: { api: ApiClient }) {
  const { runSensitive } = useStepUp();
  const list = usePagedList<ErrorReportRow>(api, '/errors');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const setResolved = async (report: ErrorReportRow, resolved: boolean) => {
    setBusyId(report.id);
    setActionError(null);
    setNotice(null);
    try {
      await runSensitive((stepUpToken) =>
        api.request(`/errors/${report.id}`, {
          method: 'PATCH',
          body: { resolved },
          stepUpToken,
        }),
      );
      setNotice(`Error report marked ${resolved ? 'resolved' : 'unresolved'}.`);
      list.reload();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="section" aria-labelledby="errors-title">
      <div className="section-head">
        <div>
          <h2 id="errors-title">Error reports</h2>
          <p className="muted">Crash and error reports submitted by clients.</p>
        </div>
        <button type="button" className="btn" onClick={list.reload}>
          Refresh
        </button>
      </div>

      {actionError ? <ErrorBanner message={actionError} /> : null}
      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {list.error ? <ErrorBanner message={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? <Loading /> : null}
      {!list.loading && !list.error && list.items.length === 0 ? (
        <Empty>No error reports yet.</Empty>
      ) : null}

      <div className="card-list">
        {list.items.map((report) => (
          <article className="item-card" key={report.id}>
            <div className="item-head">
              <div className="item-title">
                <Badge tone={severityTone(report.severity)}>{report.severity}</Badge>
                <span className="mono small">{report.source}</span>
                {report.resolved ? (
                  <Badge tone="good">Resolved</Badge>
                ) : (
                  <Badge tone="bad">Open</Badge>
                )}
              </div>
              <button
                type="button"
                className="btn btn-small"
                disabled={busyId === report.id}
                onClick={() => setResolved(report, !report.resolved)}
              >
                {busyId === report.id
                  ? 'Working…'
                  : report.resolved
                    ? 'Mark unresolved'
                    : 'Mark resolved'}
              </button>
            </div>
            <p className="item-message">{report.message}</p>
            <p className="small muted">
              Reported {formatDate(report.created_at)}
              {report.resolved && report.resolved_at
                ? ` · Resolved ${formatDate(report.resolved_at)} by ${report.resolved_by_email ?? '—'}`
                : ''}
            </p>
            {report.stack || report.device_info ? (
              <details>
                <summary>Stack and device info</summary>
                {report.stack ? <pre className="json-block">{report.stack}</pre> : null}
                {report.device_info ? (
                  <pre className="json-block">{prettyJson(report.device_info)}</pre>
                ) : null}
              </details>
            ) : null}
          </article>
        ))}
      </div>

      <Pager total={list.total} limit={list.limit} offset={list.offset} onChange={list.setOffset} />
    </section>
  );
}
