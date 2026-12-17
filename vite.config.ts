import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

const isDocker = process.env.DOCKER_DEV === 'true';
const port = Number(process.env.VITE_PORT || (isDocker ? 5174 : 5173));
const proxyTarget = process.env.VITE_PROXY_TARGET || 'http://localhost:14000';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  server: {
    host: isDocker ? '0.0.0.0' : 'localhost',
    port,
    strictPort: true,
    watch: {
      usePolling: isDocker || process.env.VITE_USE_POLLING === 'true',
      interval: 150,
    },
    hmr: {
      clientPort: port,
    },
    proxy: {
      '/api': {
        target: proxyTarget,
        changeOrigin: true,
      },
    },
  },
});
