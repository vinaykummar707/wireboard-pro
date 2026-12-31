import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { hydrateBoardStorage, useBoardStore } from './store/useBoardStore';
import { applyThemeToDocument } from './theme/tokens';
import './index.css';

const root = createRoot(document.getElementById('root')!);
root.render(<p role="status" className="p-4 text-sm">Loading board…</p>);
void hydrateBoardStorage().then(() => {
  applyThemeToDocument(useBoardStore.getState().theme);
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
