import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error caught by ErrorBoundary:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            padding: '30px',
            margin: '20px',
            background: '#FEF2F2',
            border: '2px solid #F87171',
            borderRadius: '8px',
            color: '#991B1B',
            fontFamily: 'system-ui, -apple-system, sans-serif',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
            <AlertTriangle size={28} color="#DC2626" />
            <h2 style={{ fontSize: '18px', margin: 0, fontWeight: 700 }}>
              {this.props.fallbackTitle || 'Something went wrong'}
            </h2>
          </div>
          <p style={{ fontSize: '13px', color: '#7F1D1D', marginBottom: '14px' }}>
            {this.state.error?.message || 'An unexpected error occurred.'}
          </p>
          {this.state.error?.stack && (
            <pre
              style={{
                background: '#450A0A',
                color: '#FECACA',
                padding: '12px',
                borderRadius: '6px',
                fontSize: '11px',
                overflow: 'auto',
                maxHeight: '200px',
                marginBottom: '16px',
              }}
            >
              {this.state.error.stack}
            </pre>
          )}
          <button
            onClick={this.handleReset}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              background: '#DC2626',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '6px',
              fontWeight: 600,
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={14} /> Reload App
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
