import {Component} from 'react';
import type {PropsWithChildren} from 'react';

import {copyToClipboard} from '../../utils/other.js';
import ErrorMessage from './ErrorMessage.js';

interface ErrorBoundaryState {
  error: Error | null;
}

const copyTrace = async (trace: string) => {
  await copyToClipboard(trace);
};

export default class ErrorBoundary extends Component<PropsWithChildren, ErrorBoundaryState> {
  constructor(props: PropsWithChildren) {
    super(props);
    this.state = {
      error: null,
    };
  }

  static getDerivedStateFromError(error: Error) {
    // Update state so the next render will show the fallback UI.
    return {error};
  }

  override render() {
    const {error} = this.state;
    if (error) {
      return <ErrorMessage error={error} copyTrace={copyTrace} />;
    }
    return this.props.children;
  }
}
