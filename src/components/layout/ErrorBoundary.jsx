import { Component } from 'react';

/**
 * Global Error Boundary component
 * Catches unhandled JavaScript errors anywhere in the component tree
 * Prevents white screens on crash
 */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { 
      hasError: false, 
      error: null,
      errorInfo: null 
    };
  }

  /**
   * Update state when an error is caught
   */
  static getDerivedStateFromError(error) {
    return { 
      hasError: true, 
      error 
    };
  }

  /**
   * Log error details
   */
  componentDidCatch(error, errorInfo) {
    // Log to console for debugging
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    
    this.setState({
      errorInfo
    });
  }

  /**
   * Reload the page
   */
  handleReload = () => {
    window.location.reload();
  };

  render() {
    // If an error occurred, render fallback UI
    if (this.state.hasError) {
      return (
        <div role="alert" className={`flex items-center justify-center bg-canvas p-6 ${this.props.inline ? 'min-h-[60vh]' : 'min-h-dvh'}`}>
          <div className="w-full max-w-md text-center">
            <h1 className="text-xl font-semibold text-ink">หน้านี้เปิดไม่ขึ้น</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">ข้อมูลของคุณไม่ได้หายไปไหน ลองเปิดหน้านี้ใหม่ ถ้ายังไม่ได้ให้แจ้งผู้ดูแลระบบ</p>
            <div className="mt-6 flex justify-center gap-2">
              <button type="button" onClick={this.handleReload} className="h-10 rounded-lg bg-brand px-4 text-sm font-medium text-on-brand hover:bg-brand-hover">โหลดหน้าใหม่</button>
              <a href="/command" className="inline-flex h-10 items-center rounded-lg border border-line-strong px-4 text-sm font-medium text-ink hover:bg-sunken">ไปหน้าวันนี้</a>
            </div>
            {import.meta.env.DEV && this.state.error && (
              <pre className="mt-6 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-sunken p-3 text-left text-xs text-bad">{this.state.error.toString()}{this.state.errorInfo?.componentStack}</pre>
            )}
          </div>
        </div>
      );
    }

    // If no error, render children normally
    return this.props.children;
  }
}

export default ErrorBoundary;
