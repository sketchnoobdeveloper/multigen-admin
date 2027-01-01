import type { ApiClient } from '../api';
import { usePagedList } from '../hooks';
import type { UserRow } from '../types';
import { Empty, ErrorBanner, Loading, Pager, formatDate } from '../components/ui';

export function UsersSection({ api }: { api: ApiClient }) {
  const list = usePagedList<UserRow>(api, '/users');

  return (
    <section className="section" aria-labelledby="users-title">
      <div className="section-head">
        <div>
          <h2 id="users-title">Users</h2>
          <p className="muted">Accounts and license/device activity.</p>
        </div>
        <button type="button" className="btn" onClick={list.reload}>
          Refresh
        </button>
      </div>

      {list.error ? <ErrorBanner message={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? <Loading /> : null}
      {!list.loading && !list.error && list.items.length === 0 ? (
        <Empty>No users yet.</Empty>
      ) : null}

      {list.items.length > 0 ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Email</th>
                <th>Name</th>
                <th>User ID</th>
                <th>Created</th>
                <th>Last seen</th>
                <th className="num">Redeemed</th>
                <th className="num">Generated</th>
                <th className="num">Devices</th>
              </tr>
            </thead>
            <tbody>
              {list.items.map((user) => (
                <tr key={user.id}>
                  <td>{user.email ?? '—'}</td>
                  <td>{user.display_name ?? '—'}</td>
                  <td className="mono small">{user.id}</td>
                  <td>{formatDate(user.created_at)}</td>
                  <td>{formatDate(user.last_seen_at)}</td>
                  <td className="num">{user.redeemed_licenses}</td>
                  <td className="num">{user.generated_licenses}</td>
                  <td className="num">{user.devices}</td>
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
