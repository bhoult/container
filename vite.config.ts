import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
  base: './',
  cacheDir: '.vite',
  server: { host: '127.0.0.1', fs: { strict: false } },
  worker: { format: 'es' },
  build: {
    target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 3000,
    rollupOptions: { input: { main: resolve(import.meta.dirname, 'index.html') } },
  },
  assetsInclude: ['**/*.glb', '**/*.hdr'],
});
