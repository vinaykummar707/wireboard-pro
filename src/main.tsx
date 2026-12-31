import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { hydrateBoardStorage } from './store/useBoardStore';
import './index.css';

const root = createRoot(document.getElementById('root')!);
root.render(<p role="status" className="p-4 text-sm">Loading board…</p>);
void hydrateBoardStorage().then(() => root.render(
  <StrictMode>
    <App />
  </StrictMode>,
));
