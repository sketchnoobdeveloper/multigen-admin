// Runtime configuration loader. `public/config.js` is generated at deploy time
// or edited in the repository and defines window.MULTIGEN_ADMIN_CONFIG.
// It contains only public values (never secrets).

import type { RuntimeConfig } from './types';

declare global {
  interface Window {
    MULTIGEN_ADMIN_CONFIG?: Partial<RuntimeConfig>;
  }
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = Array.from(document.scripts).some((script) => script.src === src);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = false;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load runtime configuration (config.js).'));
    document.head.appendChild(script);
  });
}

function validate(raw: Partial<RuntimeConfig> | undefined): RuntimeConfig {
  const apiBaseUrl = typeof raw?.apiBaseUrl === 'string' ? raw.apiBaseUrl.trim().replace(/\/+$/, '') : '';
  const googleClientId = typeof raw?.googleClientId === 'string' ? raw.googleClientId.trim() : '';
  if (!apiBaseUrl) {
    throw new Error('apiBaseUrl is missing from config.js. Set it to the deployed admin-api base URL.');
  }
  let parsed: URL;
  try {
    parsed = new URL(apiBaseUrl);
  } catch {
    throw new Error('apiBaseUrl in config.js is not a valid URL.');
  }
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && parsed.hostname === 'localhost') && !(parsed.protocol === 'http:' && parsed.hostname === '127.0.0.1')) {
    throw new Error('apiBaseUrl in config.js must use https (http is only accepted for localhost).');
  }
  return { apiBaseUrl, googleClientId };
}

export async function loadRuntimeConfig(): Promise<RuntimeConfig> {
  if (!window.MULTIGEN_ADMIN_CONFIG) {
    const base = import.meta.env.BASE_URL || '/';
    await loadScript(`${base}config.js`);
  }
  return validate(window.MULTIGEN_ADMIN_CONFIG);
}
