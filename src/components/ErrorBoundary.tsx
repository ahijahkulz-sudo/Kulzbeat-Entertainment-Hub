import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let display = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(display) as { error?: string; operationType?: string };
      if (parsed.error) {
        display = `Database ${parsed.operationType || 'operation'} could not be completed: ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: display };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F5F5F2] dark:bg-[#101010] text-[#101010] dark:text-white p-6">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#181818] border border-black/10 dark:border-white/10 p-8 text-center">
            <div className="mx-auto w-12 h-12 rounded-xl bg-[#FACC15]/15 text-[#FACC15] flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6 text-[#CA8A04] dark:text-[#FACC15]" />
            </div>
            <h1 className="text-xl font-bold tracking-tight mb-2">Something interrupted this view</h1>
            <p className="text-sm text-[#4A4A48] dark:text-neutral-400 mb-6 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#FACC15] text-[#101010] font-semibold text-sm hover:bg-[#EAB308] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Return Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
