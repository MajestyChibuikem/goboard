import React from 'react';
import { createBrowserRouter, Outlet } from 'react-router-dom';
import App from './App';
import { RouteErrorBoundary } from './components/RouteErrorBoundary';
import { NavigationProgress } from './components/NavigationProgress';
import { lazyPage } from './pageLoaders';
import { LIT_CLUB_LIVE } from './shared/featureFlags';

// Pages load through the router's `lazy` (not React.lazy + Suspense). The router
// finishes downloading a page before it changes the URL, keeps the current page on
// screen with a progress bar meanwhile, and a newer click cancels an older one, so
// history only records pages that actually opened.

const PageLoader = () => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
    <div className="w-8 h-8 border-3 border-neutral-200 border-t-amber-500 rounded-full animate-spin" />
    <span className="text-xs font-medium text-neutral-400 animate-pulse">Loading GoBoard...</span>
  </div>
);

const RootLayout = () => (
  <>
    <NavigationProgress />
    <Outlet />
  </>
);

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteErrorBoundary />,
    hydrateFallbackElement: <PageLoader />,
    children: [
      {
        path: '/',
        lazy: lazyPage('landing'),
        errorElement: <RouteErrorBoundary />,
      },
      {
        path: '/stats',
        lazy: lazyPage('stats'),
        errorElement: <RouteErrorBoundary />,
      },
      {
        path: '/welcome',
        lazy: lazyPage('welcome'),
        errorElement: <RouteErrorBoundary />,
      },
      {
        element: <App />,
        errorElement: <RouteErrorBoundary />,
        children: [
          { path: 'browse', lazy: lazyPage('home') },
          { path: 'profile', lazy: lazyPage('profile') },
          { path: 'admin', lazy: lazyPage('admin') },
          { path: 'project/:id', lazy: lazyPage('project') },
          // Lit Club shows a Coming soon page until LIT_CLUB_LIVE is switched on.
          { path: 'lit-club', lazy: lazyPage(LIT_CLUB_LIVE ? 'litClub' : 'litClubSoon') },
          { path: 'writing/:id', lazy: lazyPage(LIT_CLUB_LIVE ? 'writing' : 'litClubSoon') },
          { path: 'docs', lazy: lazyPage('docs') },
          { path: 'leaderboard', lazy: lazyPage('leaderboard') },
          { path: 'u/:handle', lazy: lazyPage('publicProfile') },
          { path: '*', element: <RouteErrorBoundary isNotFound /> },
        ],
      },
      {
        path: '*',
        element: <RouteErrorBoundary isNotFound />,
      },
    ],
  },
]);
