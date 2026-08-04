import { Component } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { Button } from '../ui/Button';
import { Container } from '../ui/Misc';

/**
 * Top-level error boundary.
 *
 * A render error anywhere in the tree would otherwise leave a blank page with the
 * cause only visible in the console. This shows something actionable and, in
 * development, the message itself.
 */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // A real deployment would forward this to an error tracker.
    console.error('Unhandled render error:', error, info?.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <Container size="narrow" className="flex min-h-screen flex-col items-center justify-center py-16 text-center">
        <span className="mb-5 grid h-14 w-14 place-items-center rounded-full bg-danger-100 text-danger-600">
          <AlertTriangle className="h-6 w-6" aria-hidden />
        </span>

        <h1 className="font-display text-2xl font-semibold tracking-tight">
          Something came apart at the seams
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-muted">
          An unexpected error stopped this page from rendering. Reloading usually clears it.
        </p>

        {import.meta.env.DEV && (
          <pre className="mt-5 max-w-full overflow-x-auto rounded-xl border border-danger-100 bg-danger-50 p-4 text-left text-xs text-danger-700 scroll-slim">
            {error.message}
          </pre>
        )}

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button icon={RotateCcw} onClick={() => window.location.reload()}>
            Reload the page
          </Button>
          <Button variant="secondary" icon={Home} onClick={() => window.location.assign('/')}>
            Back to home
          </Button>
        </div>
      </Container>
    );
  }
}

export default ErrorBoundary;
