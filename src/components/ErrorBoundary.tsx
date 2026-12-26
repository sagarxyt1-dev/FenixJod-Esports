import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  override componentDidCatch(error: Error) {
    console.error('UI ErrorBoundary caught:', error);
  }

  override render() {
    if (!this.state.hasError) return this.props.children;
    let displayMsg = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message) as { error?: string };
      if (parsed.error) displayMsg = parsed.error;
    } catch {
      // Plain error string
    }
    return (
      <div className="min-h-screen bg-[#07070B] text-[#F4F4F8] flex items-center justify-center p-6">
        <div className="glass-panel rounded-xl p-8 max-w-md w-full text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6 text-red-400" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold tracking-wide text-white">
              Something went wrong
            </h1>
            <p className="text-sm text-[#9CA3B8] leading-relaxed">{displayMsg}</p>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-medium transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Reload Platform
          </button>
        </div>
      </div>
    );
  }
}
