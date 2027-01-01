import { useResource } from '../hooks';
import type { ApiClient } from '../api';
import type { OverviewResponse, OverviewStats } from '../types';
import { ErrorBanner, Loading, formatDate } from '../components/ui';

const METRICS: { key: keyof OverviewStats; label: string; hint?: string }[] = [
  { key: 'users', label: 'Users' },
  { key: 'active_admin_sessions', label: 'Active admin sessions' },
  { key: 'total_licenses', label: 'Total licenses' },
  { key: 'active_licenses', label: 'Active licenses' },
  { key: 'redeemed_licenses', label: 'Redeemed licenses' },
  { key: 'devices', label: 'Registered devices' },
  { key: 'profiles', label: 'Profiles (telemetry)', hint: 'Real count; 0 until telemetry is ingested.' },
  { key: 'sessions', label: 'Browser sessions (telemetry)', hint: 'Real count; 0 until telemetry is ingested.' },
  { key: 'unresolved_errors', label: 'Unresolved error reports' },
  { key: 'flags_enabled', label: 'Feature flags enabled' },
  { key: 'releases_published', label: 'Published releases' },
  { key: 'backups', label: 'Backups stored' },
];

export function OverviewSection({ api }: { api: ApiClient }) {
  const { data, loading, error, reload } = useResource<OverviewResponse>(api, '/overview');

  return (
    <section className="section" aria-labelledby="overview-title">
      <div className="section-head">
        <div>
          <h2 id="overview-title">Overview</h2>
          <p className="muted">Live counters from the admin backend database.</p>
        </div>
        <button type="button" className="btn" onClick={reload}>
          Refresh
        </button>
      </div>

      {error ? <ErrorBanner message={error} onRetry={reload} /> : null}
      {loading && !data ? <Loading /> : null}

      {data ? (
        <>
          <div className="metric-grid">
            {METRICS.map((metric) => (
              <div className="metric-card" key={metric.key} title={metric.hint}>
                <span className="metric-value">{data.overview[metric.key].toLocaleString()}</span>
                <span className="metric-label">{metric.label}</span>
              </div>
            ))}
          </div>
          <p className="small muted">Generated at {formatDate(data.generated_at)}. Values are not cached or simulated.</p>
        </>
      ) : null}
    </section>
  );
}
