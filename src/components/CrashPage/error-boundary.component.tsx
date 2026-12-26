import { Component, ReactNode } from 'react';
import { CrashPage } from './crash-page.component';

interface ErrorBoundaryProps {
  /** the current address; a change clears the crash page */
  resetKey: string;
  onReload?: () => void;
  children?: ReactNode;
}

interface ErrorBoundaryState {
  crashed: boolean;
}

/** Shows the crash page instead of a blank screen when a page throws. */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { crashed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { crashed: true };
  }

  componentDidUpdate(prev: ErrorBoundaryProps, prevState: ErrorBoundaryState) {
    // prevState: a page that crashed as it opened must keep its crash page
    if (prevState.crashed && prev.resetKey !== this.props.resetKey) {
      this.setState({ crashed: false });
    }
  }

  render() {
    return this.state.crashed ? (
      <CrashPage onReload={this.props.onReload} />
    ) : (
      this.props.children
    );
  }
}
