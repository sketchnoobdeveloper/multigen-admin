import type { ApiClient } from '../api';
import { usePagedList } from '../hooks';
import type { AuditLogRow } from '../types';
import { Empty, ErrorBanner, Loading, Pager, formatDate, prettyJson } from '../components/ui';

export function AuditSection({ api }: { api: ApiClient }) {
  const list = usePagedList<AuditLogRow>(api, '/audit');

  return (
    <section className="section" aria-labelledby="audit-title">
      <div className="section-head">
        <div>
          <h2 id="audit-title">Audit log</h2>
          <p className="muted">Append-only record of sign-ins and administrative actions.</p>
        </div>
        <button type="button" className="btn" onClick={list.reload}>
          Refresh
        </button>
      </div>

      {list.error ? <ErrorBanner message={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? <Loading /> : null}
      {!list.loading && !list.error && list.items.length === 0 ? (
        <Empty>No audit entries yet.</Empty>
      ) : null}

      {list.items.length > 0 ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Target</th>
                <th>IP</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {list.items.map((entry) => (
                <tr key={entry.id}>
                  <td className="nowrap">{formatDate(entry.created_at)}</td>
                  <td>{entry.actor_email ?? '—'}</td>
                  <td className="mono small">{entry.action}</td>
                  <td className="mono small">{entry.target ?? '—'}</td>
                  <td className="mono small">{entry.ip ?? '—'}</td>
                  <td>
                    {entry.detail && Object.keys(entry.detail as object).length > 0 ? (
                      <details>
                        <summary>View</summary>
                        <pre className="json-block">{prettyJson(entry.detail)}</pre>
                        {entry.user_agent ? (
                          <p className="small muted">UA: {entry.user_agent}</p>
                        ) : null}
                      </details>
                    ) : (
                      '—'
                    )}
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
