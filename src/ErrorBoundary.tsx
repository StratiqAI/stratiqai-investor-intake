import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("App error:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError && this.state.error) {
      return (
        <div className="min-h-screen bg-gray-100 p-8 font-sans">
          <div className="mx-auto max-w-xl rounded-lg border border-red-200 bg-white p-6 shadow">
            <h1 className="text-lg font-semibold text-red-800">Something went wrong</h1>
            <pre className="mt-3 overflow-auto rounded bg-gray-100 p-3 text-sm text-gray-800">
              {this.state.error.message}
            </pre>
            <p className="mt-2 text-xs text-gray-500">
              Check the browser console (F12 → Console) for more details.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
