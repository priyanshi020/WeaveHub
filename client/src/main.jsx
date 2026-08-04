import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';

import App from './App';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { MetaProvider } from './context/MetaContext';
import { CartProvider } from './context/CartContext';
import { AssistantProvider } from './context/AssistantContext';
import { ApiError } from './lib/api';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      /* A 4xx is an answer, not a transient failure — only retry server errors. */
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
        return failureCount < 2;
      },
    },
    mutations: { retry: false },
  },
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <MetaProvider>
            <CartProvider>
              <AssistantProvider>
                <ErrorBoundary>
                  <App />
                </ErrorBoundary>
              </AssistantProvider>
              <Toaster
                position="bottom-center"
                gutter={10}
                toastOptions={{
                  duration: 3600,
                  className:
                    'rounded-xl border border-sand-200 bg-white text-ink shadow-lift text-sm max-w-md',
                  success: { iconTheme: { primary: '#3f8f5b', secondary: '#fff' } },
                  error: { duration: 5000, iconTheme: { primary: '#c0483c', secondary: '#fff' } },
                }}
              />
            </CartProvider>
          </MetaProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>
);
