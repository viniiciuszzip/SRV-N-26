import { defineConfig } from 'vite';

// Servidor de desenvolvimento com proxy: as requisições /api são repassadas
// para a API Node/Express na porta 3000 (evita problemas de CORS em dev).
export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
});
