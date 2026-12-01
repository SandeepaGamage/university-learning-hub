import { Component, type ReactNode } from 'react'
import { ErrorState } from './ui'

/** Keeps one broken piece (e.g. an activity) from taking down the whole page. */
export class ErrorBoundary extends Component<{ children: ReactNode; title?: string; message?: string }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.error('Component failed to render', error)
  }
  render() {
    if (this.state.failed)
      return <ErrorState title={this.props.title ?? 'This part could not be shown'} message={this.props.message ?? 'The rest of the page still works.'} onRetry={() => this.setState({ failed: false })} />
    return this.props.children
  }
}
