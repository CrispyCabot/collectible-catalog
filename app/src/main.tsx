import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import '@chrisbridewell/agent-connect/styles.css';
import '@chrisbridewell/analytics/styles.css';
import '@chrisbridewell/auth/styles.css';
import './styles.css';
import { AuthProvider } from './auth/AuthProvider.js';
import { Analytics } from './components/Analytics.js';
import { Masthead } from './components/Masthead.js';
import { SiteFooter } from './components/SiteFooter.js';
import { RequireAuth } from './components/RequireAuth.js';
import { ScrollMemory } from './components/ScrollMemory.js';
import { Account } from './routes/Account.js';
import { Admin } from './routes/Admin.js';
import { Browse } from './routes/Browse.js';
import { Checkout } from './routes/Checkout.js';
import { CollectionPage } from './routes/CollectionPage.js';
import { DeleteAccount } from './routes/DeleteAccount.js';
import { Feedback } from './routes/Feedback.js';
import { Collections } from './routes/Collections.js';
import { Credits } from './routes/Credits.js';
import { Help } from './routes/Help.js';
import { HelpArticlePage } from './routes/HelpArticlePage.js';
import { Home } from './routes/Home.js';
import { Pricing } from './routes/Pricing.js';
import { SignInPage } from './routes/SignInPage.js';
import { loadLocalCatalog } from './local/deviceCatalog.js';
import { ThemeProvider } from './theme/ThemeContext.js';

const root = document.getElementById('root');
if (!root) throw new Error('#root not found');

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } });

function render(container: HTMLElement) {
  createRoot(container).render(
    <StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <QueryClientProvider client={queryClient}>
            <ThemeProvider>
              <ScrollMemory />
              <Masthead />
              <Analytics />
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/sign-in" element={<SignInPage />} />
                <Route path="/delete-account" element={<DeleteAccount />} />
                <Route path="/browse" element={<Browse />} />
                <Route path="/credits" element={<Credits />} />
                <Route path="/feedback" element={<Feedback />} />
                <Route path="/pricing" element={<Pricing />} />
                <Route path="/help" element={<Help />} />
                <Route path="/help/:slug" element={<HelpArticlePage />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/c/:id" element={<CollectionPage />} />
                <Route path="/collections" element={<Collections />} />
                <Route path="/account" element={<Account />} />
                <Route
                  path="/admin"
                  element={
                    <RequireAuth>
                      <Admin />
                    </RequireAuth>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              <SiteFooter />
            </ThemeProvider>
          </QueryClientProvider>
        </AuthProvider>
      </BrowserRouter>
    </StrictMode>,
  );
}

void loadLocalCatalog().then(() => render(root));
