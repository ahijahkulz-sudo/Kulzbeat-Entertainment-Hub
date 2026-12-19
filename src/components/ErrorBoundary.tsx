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
        <div className="min-h-screen flex items-center justify-center bg-[#F3F6FA] dark:bg-[#1C1C1C] text-[#1A1A1A] dark:text-[#F5F5F5] p-6">
          <div className="max-w-md w-full rounded-2xl fluent-card p-8 text-center">
            <div className="mx-auto w-12 h-12 rounded-xl bg-[#0078D4]/12 dark:bg-[#50B0F0]/15 flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6 text-[#0078D4] dark:text-[#50B0F0]" />
            </div>
            <h1 className="font-display text-xl font-bold tracking-tight mb-2">
              Something interrupted this view
            </h1>
            <p className="text-sm text-[#475569] dark:text-slate-300 mb-6 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg fluent-btn-primary font-semibold text-sm whitespace-nowrap"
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
