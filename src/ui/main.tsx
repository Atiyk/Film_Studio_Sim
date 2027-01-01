import '@fontsource-variable/instrument-sans';
import '@fontsource-variable/jost';
// These two are only for posters and studio marks, which keep the lettering they were drawn with.
import '@fontsource-variable/sofia-sans-extra-condensed';
import '@fontsource/gloock';
import './styles.css';
import { Component, type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { applyTheme, autosave } from './store';

/** If a screen breaks, the game in memory is still sound, so offer a way back that keeps it. */
class Guard extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="welcome stack">
        <h2>This screen could not be shown</h2>
        <p className="dim prose">{this.state.error.message} Your game is still loaded.</p>
        <div className="actions">
          <button className="btn primary" type="button" onClick={() => { window.location.hash = '#/studio'; this.setState({ error: null }); }}>Back to the studio</button>
          <button className="btn" type="button" onClick={() => void autosave().then(() => window.location.reload())}>Save and reload</button>
        </div>
      </div>
    );
  }
}
applyTheme();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Guard>
      <App />
    </Guard>
  </StrictMode>,
);
if ('serviceWorker' in navigator && import.meta.env.PROD && location.protocol.startsWith('http')) void navigator.serviceWorker.register('./sw.js').catch(() => undefined);
