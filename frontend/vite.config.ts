import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const decoders = new Map(['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']
  .map(name => [`/draco/${name}`, {
    path: new URL(`./node_modules/three/examples/jsm/libs/draco/gltf/${name}`, import.meta.url),
    type: name.endsWith('.wasm') ? 'application/wasm' : 'text/javascript',
  }] as const));

const target = process.env.BACKEND_URL || 'http://127.0.0.1:8000';
export default defineConfig({
  plugins: [{
    name: 'local-draco',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = decoders.get(req.url ?? '');
        if (!file) return next();
        res.setHeader('Content-Type', file.type);
        res.end(readFileSync(file.path));
      });
    },
    generateBundle() {
      for (const [url, file] of decoders) {
        this.emitFile({ type: 'asset', fileName: url.slice(1), source: readFileSync(file.path) });
      }
    },
  }],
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
