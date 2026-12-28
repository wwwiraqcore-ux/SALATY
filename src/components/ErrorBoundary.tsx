import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('App boundary caught error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f9fafe] dark:bg-[#050d10] text-[#06071b] dark:text-[#e8f2f8] flex items-center justify-center p-6">
          <div className="max-w-md w-full surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-8 text-center space-y-4">
            <h1 className="text-xl font-semibold">حدث خطأ غير متوقع / Unexpected Error</h1>
            <p className="text-sm text-[#3e405e] dark:text-[#9bb5c4] leading-relaxed">
              واجه المتجر مشكلة مؤقتة. يمكنك إعادة المحاولة أو تحديث الصفحة.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#333bd5] dark:bg-[#96c8e0] text-white dark:text-[#050d10] text-sm font-semibold hover:bg-[#262db0] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                إعادة المحاولة
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] text-sm font-medium hover:bg-[#eef0fb] dark:hover:bg-[#050d10] transition-colors cursor-pointer"
              >
                تحديث
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
