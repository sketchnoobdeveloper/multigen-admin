import { useEffect, useMemo, useState } from 'react';
import { ApiClient, ApiError, errorMessage } from './api';
import type { AuthCompleteResponse, RuntimeConfig, SessionResponse } from './types';
import { Login } from './components/Login';
import { StepUpProvider } from './components/StepUp';
import { ErrorBanner, Loading, formatDate } from './components/ui';
import { OverviewSection } from './sections/OverviewSection';
import { UsersSection } from './sections/UsersSection';
import { LicensesSection } from './sections/LicensesSection';
import { EnginesSection } from './sections/EnginesSection';
import { ConfigSection } from './sections/ConfigSection';
import { FlagsSection } from './sections/FlagsSection';
import { ReleasesSection } from './sections/ReleasesSection';
import { BackupsSection } from './sections/BackupsSection';
import { LogsSection } from './sections/LogsSection';
import { ErrorsSection } from './sections/ErrorsSection';
import { AuditSection } from './sections/AuditSection';
import { MaintenanceSection } from './sections/MaintenanceSection';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'users', label: 'Users' },
  { id: 'licenses', label: 'Licenses' },
  { id: 'engines', label: 'Engines' },
  { id: 'config', label: 'App config' },
  { id: 'flags', label: 'Feature flags' },
  { id: 'releases', label: 'Releases' },
  { id: 'backups', label: 'Backups' },
  { id: 'logs', label: 'System logs' },
  { id: 'errors', label: 'Errors' },
  { id: 'audit', label: 'Audit' },
  { id: 'maintenance', label: 'Maintenance' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function App({ config }: { config: RuntimeConfig }) {
  const api = useMemo(() => new ApiClient(config.apiBaseUrl), [config.apiBaseUrl]);
  const [bootState, setBootState] = useState<'loading' | 'done'>('loading');
  const [bootError, setBootError] = useState<string | null>(null);
  const [bootNonce, setBootNonce] = useState(0);
  const [session, setSession] = useState<SessionResponse['session'] | null>(null);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('overview');
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  useEffect(() => {
    api.onUnauthorized = () => {
      api.setCsrfToken(null);
      setSession(null);
      setLoginNotice('Your admin session expired or was revoked. Sign in again.');
    };
  }, [api]);

  useEffect(() => {
    let cancelled = false;
    setBootState('loading');
    setBootError(null);
    api
      .request<SessionResponse>('/session')
      .then((response) => {
        if (cancelled) return;
        api.setCsrfToken(response.csrfToken);
        setSession(response.session);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          api.setCsrfToken(null);
          setSession(null);
          return;
        }
        setBootError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setBootState('done');
      });
    return () => {
      cancelled = true;
    };
  }, [api, bootNonce]);

  const handleAuthenticated = (response: AuthCompleteResponse) => {
    api.onUnauthorized = () => {
      api.setCsrfToken(null);
      setSession(null);
      setLoginNotice('Your admin session expired or was revoked. Sign in again.');
    };
    api.setCsrfToken(response.csrfToken);
    setLoginNotice(null);
    setSession(response.session);
    setTab('overview');
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await api.request('/auth/logout', { method: 'POST' });
      api.setCsrfToken(null);
      setSession(null);
      setLoginNotice(null);
      setTab('overview');
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.code === 'unauthorized' || err.code === 'session_expired' || err.code === 'session_revoked')
      ) {
        api.setCsrfToken(null);
        setSession(null);
      } else {
        setLogoutError(errorMessage(err));
      }
    } finally {
      setLoggingOut(false);
    }
  };

  if (bootState === 'loading') {
    return (
      <div className="login-page">
        <Loading label="Checking admin session…" />
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="login-page">
        <div className="login-card">
          <div className="brand-row">
            <span className="brand-mark" aria-hidden="true">
              M
            </span>
            <div>
              <h1>MultiGen Admin</h1>
              <p className="muted">Backend connection failed</p>
            </div>
          </div>
          <ErrorBanner message={bootError} />
          <p className="small muted">
            API URL: <code>{config.apiBaseUrl}</code>
          </p>
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setBootNonce((value) => value + 1)}
            >
              Retry connection
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <Login
        config={config}
        api={api}
        notice={loginNotice}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const renderSection = () => {
    switch (tab) {
      case 'overview':
        return <OverviewSection api={api} />;
      case 'users':
        return <UsersSection api={api} />;
      case 'licenses':
        return <LicensesSection api={api} />;
      case 'engines':
        return <EnginesSection api={api} />;
      case 'config':
        return <ConfigSection api={api} />;
      case 'flags':
        return <FlagsSection api={api} />;
      case 'releases':
        return <ReleasesSection api={api} />;
      case 'backups':
        return <BackupsSection api={api} />;
      case 'logs':
        return <LogsSection api={api} />;
      case 'errors':
        return <ErrorsSection api={api} />;
      case 'audit':
        return <AuditSection api={api} />;
      case 'maintenance':
        return <MaintenanceSection api={api} />;
      default:
        return null;
    }
  };

  const activeLabel = TABS.find((item) => item.id === tab)?.label ?? '';

  return (
    <StepUpProvider api={api}>
      <div className="app-layout">
        <header className="topbar">
          <div className="brand-row">
            <span className="brand-mark" aria-hidden="true">
              M
            </span>
            <div className="brand-text">
              <strong>MultiGen Admin</strong>
              <span className="muted small">External dashboard</span>
            </div>
          </div>
          <div className="topbar-right">
            <span className="session-email" title={session.email}>
              {session.email}
            </span>
            <button
              type="button"
              className="btn btn-small"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </header>

        {logoutError ? (
          <div className="topbar-alert">
            <ErrorBanner message={logoutError} />
          </div>
        ) : null}

        <div className="workspace">
          <nav className="sidebar" aria-label="Admin sections">
            <ul>
              {TABS.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={item.id === tab ? 'nav-button active' : 'nav-button'}
                    aria-current={item.id === tab ? 'page' : undefined}
                    onClick={() => setTab(item.id)}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
            <p className="small muted sidebar-note">
              Signed in as {session.email}. Session expires {formatDate(session.absolute_expires_at)}.
            </p>
          </nav>
          <main className="content" aria-label={activeLabel}>
            {renderSection()}
          </main>
        </div>
      </div>
    </StepUpProvider>
  );
}
