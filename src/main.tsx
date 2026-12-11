import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ThemeProvider } from '@/store/ThemeProvider';
import { ToastProvider } from '@/components/ui';
import { AppStoreProvider } from '@/store/AdminStore';
import './styles/index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <AppStoreProvider>
          <App />
        </AppStoreProvider>
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>,
);
