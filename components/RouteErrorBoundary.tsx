import React, { useState, useEffect } from 'react';
import { useRouteError, isRouteErrorResponse, useNavigate, useLocation } from 'react-router-dom';
import { WifiOff, RefreshCw, AlertTriangle, Home, ArrowLeft, HelpCircle } from 'lucide-react';
import { Button } from './Button';
import { usePageTitle } from '../utils/usePageTitle';

interface RouteErrorBoundaryProps {
  isNotFound?: boolean;
}

export const RouteErrorBoundary: React.FC<RouteErrorBoundaryProps> = ({ isNotFound: propNotFound }) => {
  const error: any = useRouteError();
  const navigate = useNavigate();
  const location = useLocation();
  const [isRetrying, setIsRetrying] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  // Determine error characteristics
  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const rawMessage = String(error?.message || error?.statusText || (typeof error === 'string' ? error : '') || '');
  const lowerMsg = rawMessage.toLowerCase();

  const isChunkError =
    lowerMsg.includes('importing a module script failed') ||
    lowerMsg.includes('failed to fetch dynamically imported module') ||
    lowerMsg.includes('loading dynamically imported module') ||
    lowerMsg.includes('error loading module');

  const isNetworkFailure =
    isOffline ||
    isChunkError ||
    lowerMsg.includes('network-request-failed') ||
    lowerMsg.includes('failed to fetch') ||
    lowerMsg.includes('offline');

  const is404 =
    propNotFound ||
    (isRouteErrorResponse(error) && error.status === 404) ||
    lowerMsg.includes('not found');
  usePageTitle(is404 ? 'Page not found' : 'Something went wrong');

  // Automatic recovery when the network comes back online
  useEffect(() => {
    if (!isNetworkFailure) return;

    const handleOnline = () => {
      setIsRetrying(true);
      setTimeout(() => {
        window.location.reload();
      }, 500);
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [isNetworkFailure]);

  const handleRetry = () => {
    setIsRetrying(true);
    // Clear chunk reload lock in case this was a deploy version mismatch
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('goboard_chunk_reload');
    }
    setTimeout(() => {
      window.location.reload();
    }, 200);
  };

  const handleGoHome = () => {
    navigate('/browse', { replace: true });
  };

  // 1. Network / Chunk Load Error
  if (isNetworkFailure) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center animate-fade-up">
        <div className="w-16 h-16 rounded-3xl bg-amber-500/10 dark:bg-amber-500/20 border border-amber-500/20 flex items-center justify-center mb-5 text-amber-600 dark:text-amber-400">
          <WifiOff className="w-8 h-8 animate-pulse" />
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 mb-3">
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
          Network Interrupted
        </span>

        <h1 className="text-xl sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100 mb-2">
          Unable to Load Page Script
        </h1>

        <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md mb-6 leading-relaxed">
          {isOffline
            ? "Your device appears to be offline. Reconnect to WiFi or mobile data and GoBoard will automatically reload."
            : "A network hiccup interrupted downloading this page module, or GoBoard was just updated. Tap reload to fetch the latest version."}
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <Button
            onClick={handleRetry}
            disabled={isRetrying}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl font-medium shadow-sm flex items-center justify-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${isRetrying ? 'animate-spin' : ''}`} />
            {isRetrying ? 'Reloading...' : 'Reload Page'}
          </Button>

          <Button
            variant="outline"
            onClick={handleGoHome}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            Go to Browse
          </Button>
        </div>

        {rawMessage && (
          <div className="mt-8 text-left max-w-md w-full">
            <button
              onClick={() => setShowDetails(!showDetails)}
              className="text-xs text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 underline"
            >
              {showDetails ? 'Hide technical details' : 'Show technical details'}
            </button>
            {showDetails && (
              <pre className="mt-2 p-3 bg-neutral-100 dark:bg-neutral-900 rounded-lg text-[11px] font-mono text-neutral-600 dark:text-neutral-400 overflow-x-auto whitespace-pre-wrap border border-neutral-200 dark:border-neutral-800">
                {rawMessage}
              </pre>
            )}
          </div>
        )}
      </div>
    );
  }

  // 2. 404 Not Found
  if (is404) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center animate-fade-up">
        <div className="w-16 h-16 rounded-3xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-5 text-neutral-400">
          <HelpCircle className="w-8 h-8" />
        </div>

        <h1 className="text-xl sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100 mb-2">
          Page Not Found
        </h1>

        <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md mb-6 leading-relaxed">
          The page at <code className="font-mono text-xs px-1.5 py-0.5 bg-neutral-100 dark:bg-neutral-800 rounded">{location.pathname}</code> does not exist or may have been moved.
        </p>

        <div className="flex items-center gap-3">
          <Button
            onClick={() => navigate(-1)}
            variant="outline"
            className="px-5 py-2.5 rounded-xl flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Go Back
          </Button>
          <Button
            onClick={handleGoHome}
            className="px-5 py-2.5 rounded-xl flex items-center gap-2"
          >
            <Home className="w-4 h-4" />
            Go to Browse
          </Button>
        </div>
      </div>
    );
  }

  // 3. Generic Uncaught Error
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center animate-fade-up">
      <div className="w-16 h-16 rounded-3xl bg-red-500/10 dark:bg-red-500/20 border border-red-500/20 flex items-center justify-center mb-5 text-red-600 dark:text-red-400">
        <AlertTriangle className="w-8 h-8" />
      </div>

      <h1 className="text-xl sm:text-2xl font-bold text-neutral-900 dark:text-neutral-100 mb-2">
        Something Went Wrong
      </h1>

      <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md mb-6 leading-relaxed">
        An unexpected error occurred while rendering this view. You can retry loading or head back to the main projects board.
      </p>

      <div className="flex flex-col sm:flex-row items-center gap-3">
        <Button
          onClick={handleRetry}
          disabled={isRetrying}
          className="w-full sm:w-auto px-6 py-2.5 rounded-xl font-medium shadow-sm flex items-center justify-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${isRetrying ? 'animate-spin' : ''}`} />
          {isRetrying ? 'Reloading...' : 'Reload Page'}
        </Button>

        <Button
          variant="outline"
          onClick={handleGoHome}
          className="w-full sm:w-auto px-5 py-2.5 rounded-xl flex items-center justify-center gap-2"
        >
          <Home className="w-4 h-4" />
          Go to Browse
        </Button>
      </div>

      {rawMessage && (
        <div className="mt-8 text-left max-w-md w-full">
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="text-xs text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 underline"
          >
            {showDetails ? 'Hide error details' : 'Show error details'}
          </button>
          {showDetails && (
            <pre className="mt-2 p-3 bg-neutral-100 dark:bg-neutral-900 rounded-lg text-[11px] font-mono text-red-600 dark:text-red-400 overflow-x-auto whitespace-pre-wrap border border-neutral-200 dark:border-neutral-800">
              {rawMessage}
            </pre>
          )}
        </div>
      )}
    </div>
  );
};
