import React from 'react';

interface Props {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Global error boundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div className="min-h-screen flex items-center justify-center bg-[#F4F3EF] text-[#0B0C0E] p-6">
            <div className="max-w-md w-full bg-white border border-[#0B0C0E]/15 p-8">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#DC2626] mb-3">
                <span className="h-2 w-2 bg-[#DC2626]" />
                SYSTEM FAULT
              </div>
              <h1 className="font-display text-3xl font-bold uppercase tracking-tight mb-2">
                Something went wrong
              </h1>
              <p className="text-sm text-[#575A63] mb-6">
                An unexpected interface error interrupted this view. Reload to recover the session.
              </p>
              <button
                onClick={() => window.location.reload()}
                className="w-full h-11 bg-[#0B0C0E] text-white hover:bg-[#1A1C20] text-xs font-mono uppercase tracking-[0.14em] font-semibold"
              >
                Reload Terminal
              </button>
            </div>
          </div>
        )
      );
    }
    return this.props.children;
  }
}
