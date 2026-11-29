import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props { children: ReactNode; fallback?: ReactNode }
interface State { error: Error | null }

/**
 * Keeps one broken component (a game, a scene) from blanking the whole site.
 * Errors are logged to the console so they show up in browser devtools and in any
 * monitoring hooked onto console.error / window error events.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary]", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    if (this.props.fallback) return this.props.fallback;
    return (
      <div role="alert" className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-lg font-semibold">This part of the site failed to load.</p>
        <p className="max-w-sm text-sm text-muted-foreground">Reload the page to try again. If it keeps happening, the rest of the site still works from the menu.</p>
        <div className="flex gap-3">
          <button type="button" onClick={() => this.setState({ error: null })} className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted">Try again</button>
          <button type="button" onClick={() => window.location.reload()} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground hover:opacity-90">Reload page</button>
        </div>
      </div>
    );
  }
}
