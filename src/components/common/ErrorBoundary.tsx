import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'حدث خطأ غير متوقع',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-gray-50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center border border-gray-200 shadow-lg space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-800 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h2 className="text-lg font-black text-gray-900">
              عذراً، حدث خطأ مؤقت في العرض
            </h2>
            <p className="text-xs text-gray-500 leading-relaxed">
              حافظنا على سلتك وبياناتك بأمان. يمكنك إعادة تحميل الصفحة للاستمرار بشكل طبيعي.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-3 px-5 bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>إعادة تحميل متجر الوقزة</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
