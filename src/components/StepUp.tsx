import { createContext, useCallback, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import type { PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/browser';
import { ApiClient, ApiError, errorMessage } from '../api';
import { performAuthentication } from '../webauthn';

interface StepUpContextValue {
  /** Run a sensitive API action with a fresh single-use passkey step-up token. */
  runSensitive: <T>(action: (stepUpToken: string) => Promise<T>) => Promise<T>;
}

const StepUpContext = createContext<StepUpContextValue | null>(null);

export function useStepUp(): StepUpContextValue {
  const value = useContext(StepUpContext);
  if (!value) throw new Error('useStepUp must be used inside StepUpProvider.');
  return value;
}

interface PendingStepUp {
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
  reason: string;
}

export function StepUpProvider({
  api,
  children,
}: {
  api: ApiClient;
  children: ReactNode;
}) {
  const [pending, setPending] = useState<PendingStepUp | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestStepUp = useCallback((reason: string): Promise<string> => {
    setError(null);
    setBusy(false);
    return new Promise<string>((resolve, reject) => {
      setPending({ resolve, reject, reason });
    });
  }, []);

  const runSensitive = useCallback(
    async <T,>(action: (stepUpToken: string) => Promise<T>): Promise<T> => {
      const token = await requestStepUp('Confirm this sensitive action with your passkey.');
      try {
        return await action(token);
      } finally {
        // Step-up tokens are single-use; never reuse them after an attempt.
      }
    },
    [requestStepUp],
  );

  const cancel = () => {
    if (!pending || busy) return;
    pending.reject(new Error('Step-up cancelled. The action was not performed.'));
    setPending(null);
    setError(null);
  };

  const verify = async () => {
    if (!pending || busy) return;
    setBusy(true);
    setError(null);
    try {
      const optionsResponse = await api.request<{
        stepUpId: string;
        options: PublicKeyCredentialRequestOptionsJSON;
        expires_at: string;
      }>('/stepup/options', { method: 'POST', body: {} });
      const assertion = await performAuthentication(optionsResponse.options);
      const verified = await api.request<{ stepUpToken: string; expires_at: string }>(
        '/stepup/verify',
        {
          method: 'POST',
          body: { stepUpId: optionsResponse.stepUpId, response: assertion },
        },
      );
      pending.resolve(verified.stepUpToken);
      setPending(null);
      setBusy(false);
    } catch (err) {
      setBusy(false);
      if (
        err instanceof ApiError &&
        (err.code === 'unauthorized' || err.code === 'session_expired' || err.code === 'session_revoked')
      ) {
        pending.reject(err);
        setPending(null);
        return;
      }
      setError(errorMessage(err));
    }
  };

  return (
    <StepUpContext.Provider value={{ runSensitive }}>
      {children}
      {pending ? (
        <div className="modal-backdrop" role="presentation">
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="stepup-title"
          >
            <h2 id="stepup-title">Passkey verification required</h2>
            <p className="muted">{pending.reason}</p>
            <p className="small muted">
              A single-use step-up token valid for 5 minutes is issued after your passkey is
              verified. Passwords and codes are never used.
            </p>
            {error ? (
              <div className="banner banner-error" role="alert">
                {error}
              </div>
            ) : null}
            <div className="modal-actions">
              <button type="button" className="btn" onClick={cancel} disabled={busy}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={verify} disabled={busy}>
                {busy ? 'Waiting for passkey…' : 'Verify with passkey'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </StepUpContext.Provider>
  );
}
