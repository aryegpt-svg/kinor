import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// mode "preview" builds a single-file, device-only version (no server, hash routing)
// that can be hosted anywhere as one HTML page.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  resolve: {
    alias: {
      '@kinor/theory': r('../../packages/theory/src/index.ts'),
      '@kinor/core': r('../../packages/core/src/index.ts'),
    },
  },
  // mode "pages" builds the static website (GitHub Pages): device-only data like the preview,
  // but as normal files with the manifest and service worker, so it installs as an app.
  define: {
    __KINOR_MODE__: JSON.stringify(mode === 'preview' || mode === 'pages' ? 'local' : 'server'),
    __KINOR_SITE__: JSON.stringify(mode === 'pages'),
  },
  base: mode === 'preview' || mode === 'pages' ? './' : '/',
  build: {
    target: 'es2022',
    sourcemap: mode !== 'preview',
    assetsInlineLimit: mode === 'preview' ? 100_000_000 : 4096,
    cssCodeSplit: false,
    rollupOptions: mode === 'preview' ? { output: { codeSplitting: false } } : {},
  },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8787' },
  },
}));
