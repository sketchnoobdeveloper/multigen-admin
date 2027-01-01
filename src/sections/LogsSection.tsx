import type { ApiClient } from '../api';
import { usePagedList } from '../hooks';
import type { SystemLogRow } from '../types';
import { Badge, Empty, ErrorBanner, Loading, Pager, formatDate, prettyJson } from '../components/ui';

function levelTone(level: string): 'neutral' | 'good' | 'warn' | 'bad' | 'info' {
  switch (level.toLowerCase()) {
    case 'error':
    case 'fatal':
    case 'critical':
      return 'bad';
    case 'warn':
    case 'warning':
      return 'warn';
    case 'info':
      return 'info';
    case 'debug':
    case 'trace':
      return 'neutral';
    default:
      return 'neutral';
  }
}

export function LogsSection({ api }: { api: ApiClient }) {
  const list = usePagedList<SystemLogRow>(api, '/logs');

  return (
    <section className="section" aria-labelledby="logs-title">
      <div className="section-head">
        <div>
          <h2 id="logs-title">System logs</h2>
          <p className="muted">Backend and app telemetry rows received by the server.</p>
        </div>
        <button type="button" className="btn" onClick={list.reload}>
          Refresh
        </button>
      </div>

      {list.error ? <ErrorBanner message={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? <Loading /> : null}
      {!list.loading && !list.error && list.items.length === 0 ? (
        <Empty>No system logs stored yet.</Empty>
      ) : null}

      {list.items.length > 0 ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Level</th>
                <th>Source</th>
                <th>Message</th>
                <th>Context</th>
              </tr>
            </thead>
            <tbody>
              {list.items.map((log) => (
                <tr key={log.id}>
                  <td className="nowrap">{formatDate(log.created_at)}</td>
                  <td>
                    <Badge tone={levelTone(log.level)}>{log.level}</Badge>
                  </td>
                  <td className="mono small">{log.source}</td>
                  <td className="message-cell">{log.message}</td>
                  <td>
                    {log.context !== null && log.context !== undefined ? (
                      <details>
                        <summary>View</summary>
                        <pre className="json-block">{prettyJson(log.context)}</pre>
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
