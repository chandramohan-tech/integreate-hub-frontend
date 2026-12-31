import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const backendTarget = 'http://127.0.0.1:8001';

export default defineConfig(({ mode }) => {
  const { VITE_API_BASE_URL } = loadEnv(mode, process.cwd(), 'VITE_');
  if (mode === 'production') {
    let apiUrl;
    try {
      apiUrl = new URL(VITE_API_BASE_URL);
    } catch {
      throw new Error('Set VITE_API_BASE_URL to the public HTTPS Railway API origin before building.');
    }
    if (
      apiUrl.protocol !== 'https:'
      || apiUrl.pathname !== '/'
      || apiUrl.search
      || apiUrl.hash
      || apiUrl.username
      || apiUrl.password
    ) {
      throw new Error('VITE_API_BASE_URL must be an HTTPS origin without a path or credentials.');
    }
  }

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': {
          target: backendTarget,
          changeOrigin: true,
        },
        '/admin': {
          target: backendTarget,
          changeOrigin: true,
        },
        '/static': {
          target: backendTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
