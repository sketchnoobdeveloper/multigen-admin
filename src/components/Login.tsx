import { useState } from 'react';
import type { AuthenticationResponseJSON } from '@simplewebauthn/browser';
import type { PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/browser';
import type { PublicKeyCredentialCreationOptionsJSON } from '@simplewebauthn/browser';
import { ApiClient, ApiError, errorMessage } from '../api';
import type { AuthCompleteResponse, GoogleAuthResponse, RuntimeConfig } from '../types';
import { performAuthentication, performRegistration, supportsPasskeys } from '../webauthn';
import { GoogleSignInButton } from './GoogleSignInButton';
import { Notice } from './ui';

interface Props {
  config: RuntimeConfig;
  api: ApiClient;
  notice?: string | null;
  onAuthenticated: (response: AuthCompleteResponse) => void;
}

type BusyStage =
  | null
  | 'google'
  | 'register_options'
  | 'register_prompt'
  | 'register_verify'
  | 'login_options'
  | 'login_prompt'
  | 'login_verify';

const STAGE_TEXT: Record<Exclude<BusyStage, null>, string> = {
  google: 'Verifying your Google account…',
  register_options: 'Preparing passkey registration…',
  register_prompt: 'Complete the passkey prompt to create your admin passkey…',
  register_verify: 'Verifying new passkey…',
  login_options: 'Preparing passkey sign-in…',
  login_prompt: 'Complete the passkey prompt to sign in…',
  login_verify: 'Verifying passkey…',
};

export function Login({ config, api, notice, onAuthenticated }: Props) {
  const [busy, setBusy] = useState<BusyStage>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const handleCredential = async (idToken: string) => {
    if (busy) return;
    setError(null);
    setErrorCode(null);
    setBusy('google');
    try {
      const google = await api.request<GoogleAuthResponse>('/auth/google', {
        method: 'POST',
        body: { id_token: idToken },
        skipCsrf: true,
      });
      if (google.next === 'webauthn_register') {
        setBusy('register_options');
        const optionsResponse = await api.request<{ options: PublicKeyCredentialCreationOptionsJSON }>(
          '/auth/webauthn/register/options',
          { method: 'POST', body: { ticket: google.ticket }, skipCsrf: true },
        );
        setBusy('register_prompt');
        const registration = await performRegistration(optionsResponse.options);
        setBusy('register_verify');
        const result = await api.request<AuthCompleteResponse>('/auth/webauthn/register/verify', {
          method: 'POST',
          body: { ticket: google.ticket, response: registration },
          skipCsrf: true,
        });
        onAuthenticated(result);
      } else {
        setBusy('login_options');
        const optionsResponse = await api.request<{ options: PublicKeyCredentialRequestOptionsJSON }>(
          '/auth/webauthn/login/options',
          { method: 'POST', body: { ticket: google.ticket }, skipCsrf: true },
        );
        setBusy('login_prompt');
        const assertion: AuthenticationResponseJSON = await performAuthentication(
          optionsResponse.options,
        );
        setBusy('login_verify');
        const result = await api.request<AuthCompleteResponse>('/auth/webauthn/login/verify', {
          method: 'POST',
          body: { ticket: google.ticket, response: assertion },
          skipCsrf: true,
        });
        onAuthenticated(result);
      }
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) setErrorCode(err.code);
    } finally {
      setBusy(null);
    }
  };

  const passkeySupported = supportsPasskeys();

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="brand-row">
          <span className="brand-mark" aria-hidden="true">
            M
          </span>
          <div>
            <h1>MultiGen Admin</h1>
            <p className="muted">Secure external control panel</p>
          </div>
        </div>

        {notice ? <Notice tone="warn">{notice}</Notice> : null}

        <div className="login-security">
          <p>
            Sign-in requires an allowlisted Google account <strong>and</strong> a registered
            passkey. Google sign-in alone never creates a session.
          </p>
          <ul>
            <li>First sign-in registers a WebAuthn passkey for your account.</li>
            <li>Later sign-ins verify that passkey on this device.</li>
            <li>Sensitive actions ask for a fresh passkey confirmation.</li>
          </ul>
        </div>

        {!config.googleClientId ? (
          <Notice tone="warn">
            <strong>Setup required:</strong> <code>googleClientId</code> is empty in{' '}
            <code>public/config.js</code>. Create a Google OAuth 2.0 Web client ID with authorized
            JavaScript origin <code>{window.location.origin}</code>, then set the same value in the
            <code> GOOGLE_CLIENT_ID</code> secret of <code>admin-api</code> and in{' '}
            <code>config.js</code>. Google sign-in is disabled until then.
          </Notice>
        ) : !passkeySupported ? (
          <Notice tone="error">
            This browser or connection does not support WebAuthn passkeys. Open the dashboard over
            HTTPS in a browser with passkey support.
          </Notice>
        ) : (
          <div className="login-action">
            <GoogleSignInButton
              clientId={config.googleClientId}
              disabled={busy !== null}
              onCredential={handleCredential}
            />
            {busy ? (
              <div className="state-inline" role="status" aria-live="polite">
                <span className="spinner" aria-hidden="true" />
                <span>{STAGE_TEXT[busy]}</span>
              </div>
            ) : null}
          </div>
        )}

        {error ? (
          <div className="banner banner-error" role="alert">
            <span>{error}</span>
            {errorCode ? <code className="error-code">{errorCode}</code> : null}
          </div>
        ) : null}

        <p className="login-footnote muted">
          Only the allowlisted administrator account can use this dashboard. Every action is
          audited and rate limited.
        </p>
      </div>
    </div>
  );
}
