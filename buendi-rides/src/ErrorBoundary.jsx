import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error, info) {
    console.error('Buendi-Rides ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#f3e4e3',
            color: '#000000',
            padding: '24px',
          }}
        >
          <div
            style={{
              maxWidth: '500px',
              width: '100%',
              backgroundColor: '#ffffff',
              border: '2px solid #000000',
              borderRadius: '20px',
              padding: '28px',
              boxShadow: '0 8px 0 #000000',
              textAlign: 'center',
            }}
          >
            <h1 style={{ fontFamily: 'var(--main-font)', fontSize: '40px', marginBottom: '8px' }}>
              SOMETHING WENT WRONG
            </h1>
            <p style={{ fontFamily: 'system-ui, sans-serif', fontSize: '14px', marginBottom: '20px' }}>
              {this.state.errorMessage}
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{
                  fontFamily: 'var(--main-font)',
                  fontSize: '20px',
                  padding: '8px 20px',
                  backgroundColor: '#a86d7d',
                  border: '2px solid #000000',
                  borderRadius: '10px',
                  cursor: 'pointer',
                }}
              >
                RELOAD PAGE
              </button>
              <button
                type="button"
                onClick={() => {
                  window.location.href = '/';
                }}
                style={{
                  fontFamily: 'var(--main-font)',
                  fontSize: '20px',
                  padding: '8px 20px',
                  backgroundColor: '#ecd8d6',
                  border: '2px solid #000000',
                  borderRadius: '10px',
                  cursor: 'pointer',
                }}
              >
                GO HOME
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}