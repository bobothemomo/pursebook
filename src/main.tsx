import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { seedDemoData } from './data/demoData';
import { I18nProvider } from './i18n/I18nContext.tsx';

if (new URLSearchParams(window.location.search).has('demo')) seedDemoData();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </StrictMode>,
);
