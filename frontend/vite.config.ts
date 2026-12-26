import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const target = process.env.BACKEND_URL || 'http://127.0.0.1:8000';
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: 3000, strictPort: true,
    watch: { usePolling: process.env.CONTAINER_DEV === '1' },
    proxy: {
      '^/ws$': { target, ws: true },
      '/get-weather': { target },
    },
  },
});
