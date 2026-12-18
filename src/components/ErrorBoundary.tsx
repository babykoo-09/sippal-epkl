import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Terjadi kesalahan tidak terduga.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `Kesalahan akses data (${parsed.operationType || 'operasi'}): ${parsed.error}`;
        }
      } catch {
        // plain error message
      }
      return (
        <div className="min-h-[100dvh] flex items-center justify-center bg-[#F6F8F4] text-[#1A221A] p-6">
          <div className="max-w-lg w-full epkl-card p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#CC0000]">
              Terjadi Gangguan Sistem
            </h2>
            <p className="text-sm text-[#4A554A] leading-relaxed break-words">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="epkl-btn-primary px-4 py-2.5 text-sm cursor-pointer"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
