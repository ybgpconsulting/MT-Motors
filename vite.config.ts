import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  define: {
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  // One self-contained server file: nothing to install where it runs.
  ssr: { noExternal: true },
  build: {
    target: isSsrBuild ? 'node22' : 'es2020',
    copyPublicDir: !isSsrBuild,
    cssCodeSplit: true,
    assetsInlineLimit: 2048,
    rollupOptions: isSsrBuild ? {} : {
      output: {
        // Keep the React runtime in its own long-lived chunk so route code
        // (including the lazy-loaded admin dashboard) can be cached separately.
        manualChunks(id: string) {
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/react-router') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'vendor';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:3000',
      '/media': 'http://127.0.0.1:3000',
    },
  },
}));
