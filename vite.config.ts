import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],
    root: './src/renderer',
    base: './',
    optimizeDeps: {
      exclude: [
        // 排除Cornerstone3D的worker文件，避免找不到的问题
        'decodeImageFrameWorker.js',
      ]
    },
    build: {
      outDir: '../../dist',
      emptyOutDir: true,
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'src/renderer/index.html')
        },
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom'],
            zustand: ['zustand']
          }
        }
      }
    },
    server: {
      port: 5173,
      strictPort: true,
      host: true
    },
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src/renderer'),
        '@main': resolve(__dirname, 'src/main'),
        '@preload': resolve(__dirname, 'src/preload'),
        '@types': resolve(__dirname, 'src/types')
      }
    },
    define: {
      __VERSION__: JSON.stringify(process.env.npm_package_version || '1.0.0')
    }
  };
});
