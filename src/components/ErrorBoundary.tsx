import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Đã xảy ra lỗi ngoài ý muốn.',
    };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  public render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F9FAF8] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2E7E0] rounded-xl p-8 space-y-4">
            <h1 className="font-display text-2xl font-bold text-[#15221B]">
              Rất tiếc, đã có sự cố hiển thị
            </h1>
            <p className="text-sm text-[#4B5D52] leading-relaxed">
              Hệ thống gặp gián đoạn tạm thời khi tải dữ liệu chiến dịch. Bạn có thể tải lại trang để tiếp tục ủng hộ.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F6A4A] rounded-lg hover:bg-[#0B5339] transition-colors cursor-pointer"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
