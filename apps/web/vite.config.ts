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
  define: {
    __KINOR_MODE__: JSON.stringify(mode === 'preview' ? 'local' : 'server'),
  },
  base: mode === 'preview' ? './' : '/',
  build: {
    target: 'es2022',
    sourcemap: mode !== 'preview',
    assetsInlineLimit: mode === 'preview' ? 100_000_000 : 4096,
    cssCodeSplit: false,
    rollupOptions: mode === 'preview' ? { output: { inlineDynamicImports: true } } : {},
  },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8787' },
  },
}));
