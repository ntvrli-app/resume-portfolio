import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        configure(proxy) {
          // The local UI and Worker use different ports. Translate only a valid
          // same-origin development request; preserve foreign/missing origins.
          proxy.on('proxyReq', (outgoing, incoming) => {
            if (incoming.headers.origin === `http://${incoming.headers.host}`)
              outgoing.setHeader('Origin', 'http://127.0.0.1:8787');
          });
        },
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'] },
  build: { sourcemap: false },
});
