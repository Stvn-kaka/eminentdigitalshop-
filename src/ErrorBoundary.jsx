import { Component } from 'react'
export default class ErrorBoundary extends Component {
  state = { err: null }
  static getDerivedStateFromError(err) { return { err } }
  render() {
    if (!this.state.err) return this.props.children
    return (
      <div style={{ maxWidth: 480, margin: '80px auto', padding: 20, fontFamily: 'Inter, sans-serif', textAlign: 'center' }}>
        <h1 style={{ fontFamily: 'Playfair Display, serif', fontSize: 28 }}>Something went wrong</h1>
        <p style={{ margin: '12px 0 20px', opacity: 0.7 }}>Please reload the page. If it keeps happening, go back to the home page.</p>
        <a href="/" style={{ background: '#0b4d0b', color: '#fff', padding: '12px 24px', borderRadius: 999, textDecoration: 'none', fontWeight: 600 }}>Go to home page</a>
        <pre style={{ marginTop: 24, fontSize: 12, opacity: 0.5, whiteSpace: 'pre-wrap' }}>{String(this.state.err.message || this.state.err)}</pre>
      </div>
    )
  }
}
