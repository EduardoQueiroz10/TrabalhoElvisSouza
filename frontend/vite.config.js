import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Em desenvolvimento o site roda na porta 5500 e repassa /api para o back-end (porta 3000).
// Em produção, `npm run build` gera a pasta dist, que o próprio back-end entrega.
export default defineConfig({
  plugins: [react()],
  server: { port: 5500, proxy: { '/api': 'http://localhost:3000' } },
  test: { environment: 'jsdom', globals: true, setupFiles: ['./tests/setup.js'], testTimeout: 20000, include: ['tests/**/*.test.jsx'] },
});
