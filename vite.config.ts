import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { wireboardPwaPlugin } from './scripts/pwaPlugin';

export default defineConfig({
  plugins: [react(), tailwindcss(), wireboardPwaPlugin()],
  server: { port: 5173, host: true },
});
