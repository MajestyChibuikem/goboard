import React, { Suspense } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import App from './App';
import { RouteErrorBoundary } from './components/RouteErrorBoundary';
import { lazyWithRetry } from './utils/lazyWithRetry';

const LandingPage = lazyWithRetry(() => import('./pages/LandingPage'));
const HomePage = lazyWithRetry(() => import('./pages/HomePage'));
const ProfilePage = lazyWithRetry(() => import('./pages/ProfilePage'));
const AdminPage = lazyWithRetry(() => import('./pages/AdminPage'));
const ProjectPage = lazyWithRetry(() => import('./pages/ProjectPage'));
const LitClubPage = lazyWithRetry(() => import('./pages/LitClubPage'));
const WritingPage = lazyWithRetry(() => import('./pages/WritingPage'));
const WelcomePage = lazyWithRetry(() => import('./pages/WelcomePage'));
const DocsPage = lazyWithRetry(() => import('./pages/DocsPage'));
const StatsPage = lazyWithRetry(() => import('./pages/StatsPage'));
const PublicProfilePage = lazyWithRetry(() => import('./pages/PublicProfilePage'));
const LeaderboardPage = lazyWithRetry(() => import('./pages/LeaderboardPage'));

const PageLoader = () => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
    <div className="w-8 h-8 border-3 border-neutral-200 border-t-amber-500 rounded-full animate-spin" />
    <span className="text-xs font-medium text-neutral-400 animate-pulse">Loading GoBoard...</span>
  </div>
);

const withSuspense = (Component: React.ComponentType) => (
  <Suspense fallback={<PageLoader />}>
    <Component />
  </Suspense>
);

export const router = createBrowserRouter([
  {
    path: '/',
    element: withSuspense(LandingPage),
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/stats',
    element: withSuspense(StatsPage),
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/welcome',
    element: withSuspense(WelcomePage),
    errorElement: <RouteErrorBoundary />,
  },
  {
    element: <App />,
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        path: 'browse',
        element: withSuspense(HomePage),
      },
      {
        path: 'profile',
        element: withSuspense(ProfilePage),
      },
      {
        path: 'admin',
        element: withSuspense(AdminPage),
      },
      {
        path: 'project/:id',
        element: withSuspense(ProjectPage),
      },
      {
        path: 'lit-club',
        element: withSuspense(LitClubPage),
      },
      {
        path: 'writing/:id',
        element: withSuspense(WritingPage),
      },
      {
        path: 'docs',
        element: withSuspense(DocsPage),
      },
      {
        path: 'leaderboard',
        element: withSuspense(LeaderboardPage),
      },
      {
        path: 'u/:handle',
        element: withSuspense(PublicProfilePage),
      },
      {
        path: '*',
        element: <RouteErrorBoundary isNotFound />,
      },
    ],
  },
  {
    path: '*',
    element: <RouteErrorBoundary isNotFound />,
  },
]);
