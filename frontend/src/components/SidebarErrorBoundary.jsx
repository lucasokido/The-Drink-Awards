import React from 'react';

export default class SidebarErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado ao renderizar esta aba.'
    };
  }

  componentDidCatch(error, info) {
    console.error('[SidebarErrorBoundary]', error, info);
  }

  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="wb-sidebar-body padded">
          <div className="alert-error">
            <strong>Erro ao abrir esta aba:</strong>
            <p style={{ marginTop: 6 }}>{this.state.errorMessage}</p>
          </div>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => {
              this.setState({ hasError: false, errorMessage: '' });
              this.props.onRecover?.();
            }}
          >
            Voltar para Placar
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}