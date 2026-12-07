import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Porta fixa: os dados ficam guardados no navegador para http://localhost:5173.
// Se a porta mudar, o navegador trata como outro site e os dados "somem".
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, open: true, host: 'localhost' },
  preview: { port: 5173, strictPort: true, open: true },
});
