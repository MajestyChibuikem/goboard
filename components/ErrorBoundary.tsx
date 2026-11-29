import React from 'react';
import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react';
import { Button } from './Button';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  isRetrying: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  private onlineListener: (() => void) | null = null;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, isRetrying: false };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  componentDidMount() {
    this.onlineListener = () => {
      if (this.state.hasError) {
        this.handleHardReload();
      }
    };
    window.addEventListener('online', this.onlineListener);
  }

  componentWillUnmount() {
    if (this.onlineListener) {
      window.removeEventListener('online', this.onlineListener);
    }
  }

  handleHardReload = () => {
    this.setState({ isRetrying: true });
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('goboard_chunk_reload');
    }
    setTimeout(() => {
      window.location.reload();
    }, 200);
  };

  handleReset = () => {
    this.setState({ hasError: false, error: null, isRetrying: false });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      const rawMsg = String(this.state.error?.message || '').toLowerCase();
      const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
      const isChunkOrNetwork =
        isOffline ||
        rawMsg.includes('importing a module script failed') ||
        rawMsg.includes('failed to fetch dynamically imported module') ||
        rawMsg.includes('loading dynamically imported module') ||
        rawMsg.includes('network') ||
        rawMsg.includes('offline');

      if (isChunkOrNetwork) {
        return (
          <div className="flex flex-col items-center justify-center py-20 px-6 text-center animate-fade-up">
            <div className="w-16 h-16 bg-amber-500/10 dark:bg-amber-500/20 rounded-2xl flex items-center justify-center mb-4 text-amber-600 dark:text-amber-400">
              <WifiOff className="w-8 h-8 animate-pulse" />
            </div>
            <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mb-2">
              Network Connection Interrupted
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-sm mb-6 leading-relaxed">
              Unable to load application resources due to an interrupted connection. Check your internet connection and reload.
            </p>
            <div className="flex items-center gap-3">
              <Button
                variant="primary"
                className="rounded-xl px-5 py-2.5 font-medium flex items-center gap-2"
                onClick={this.handleHardReload}
                disabled={this.state.isRetrying}
              >
                <RefreshCw className={`w-4 h-4 ${this.state.isRetrying ? 'animate-spin' : ''}`} />
                {this.state.isRetrying ? 'Reloading...' : 'Reload App'}
              </Button>
            </div>
          </div>
        );
      }

      return (
        <div className="flex flex-col items-center justify-center py-20 px-6 text-center animate-fade-up">
          <div className="w-14 h-14 bg-red-50 dark:bg-red-950/40 rounded-2xl flex items-center justify-center mb-4">
            <AlertTriangle className="w-7 h-7 text-red-500" />
          </div>
          <h2 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 mb-1">
            Something went wrong
          </h2>
          <p className="text-[13px] text-neutral-500 dark:text-neutral-400 max-w-sm mb-6">
            An unexpected error occurred. Try refreshing the page or click below to retry.
          </p>
          <div className="flex items-center gap-3">
            <Button variant="outline" className="rounded-xl" onClick={this.handleReset}>
              <RefreshCw className="w-4 h-4" />
              Try Again
            </Button>
            <Button variant="primary" className="rounded-xl" onClick={this.handleHardReload}>
              Reload Page
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
