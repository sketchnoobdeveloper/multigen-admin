import { useEffect, useRef, useState } from 'react';

interface Props {
  clientId: string;
  disabled?: boolean;
  onCredential: (idToken: string) => void;
}

export function GoogleSignInButton({ clientId, disabled = false, onCredential }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onCredential);
  callbackRef.current = onCredential;
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    const startedAt = Date.now();

    const tryRender = () => {
      if (cancelled) return;
      const gis = window.google?.accounts?.id;
      const container = containerRef.current;
      if (gis && container) {
        try {
          gis.initialize({
            client_id: clientId,
            callback: (response) => {
              if (response.credential) callbackRef.current(response.credential);
            },
            auto_select: false,
            cancel_on_tap_outside: true,
            ux_mode: 'popup',
            context: 'signin',
            itp_support: true,
          });
          if (typeof gis.disableAutoSelect === 'function') gis.disableAutoSelect();
          container.innerHTML = '';
          gis.renderButton(container, {
            type: 'standard',
            theme: 'filled_black',
            size: 'large',
            text: 'signin_with',
            shape: 'pill',
            logo_alignment: 'left',
            width: 280,
          });
          setStatus('ready');
        } catch {
          setStatus('error');
        }
        return;
      }
      if (Date.now() - startedAt > 12000) {
        setStatus('error');
        return;
      }
      timer = window.setTimeout(tryRender, 150);
    };

    tryRender();
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [clientId]);

  if (status === 'error') {
    return (
      <div className="banner banner-error" role="alert">
        Google sign-in could not load from accounts.google.com. Check your connection or content
        blocker, then reload this page.
      </div>
    );
  }

  return (
    <div className="google-button-wrap" aria-busy={status === 'loading'}>
      <div
        ref={containerRef}
        className={disabled ? 'google-button disabled' : 'google-button'}
        aria-disabled={disabled}
      />
      {status === 'loading' ? <span className="muted">Loading Google sign-in…</span> : null}
    </div>
  );
}
