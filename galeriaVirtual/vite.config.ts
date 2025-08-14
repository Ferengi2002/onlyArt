import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());

  const API_URL = env.VITE_API_URL;
  const IMAGE_URL = env.VITE_IMAGE_URL;

  const apiBase = new URL(API_URL).origin;
  const imageBase = new URL(IMAGE_URL).origin;

  return {
    plugins: [react()],
    define: {
      'process.env': env,
    },
    server: {
      port: 3000,
      proxy: {
        '/api': {
          target: apiBase,
          changeOrigin: true,
          secure: false,
        },
        '/artworks/images': {
          target: imageBase,
          changeOrigin: true,
          secure: false,
        },
      },
    },
  };
});
