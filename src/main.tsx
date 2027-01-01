import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { loadRuntimeConfig } from './config';
import { App } from './App';
import './styles.css';
import type { RuntimeConfig } from './types';

function renderFatal(message: string): void {
  const root = document.getElementById('root');
  if (!root) return;
  root.innerHTML = '';
  const wrapper = document.createElement('div');
  wrapper.className = 'login-page';
  const card = document.createElement('div');
  card.className = 'login-card';
  const heading = document.createElement('h1');
  heading.textContent = 'MultiGen Admin';
  const text = document.createElement('p');
  text.className = 'banner banner-error';
  text.setAttribute('role', 'alert');
  text.textContent = message;
  card.append(heading, text);
  wrapper.append(card);
  root.append(wrapper);
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element missing');
}

loadRuntimeConfig()
  .then((config: RuntimeConfig) => {
    createRoot(rootElement).render(
      <StrictMode>
        <App config={config} />
      </StrictMode>,
    );
  })
  .catch((error: unknown) => {
    renderFatal(error instanceof Error ? error.message : 'Failed to load dashboard configuration.');
  });
