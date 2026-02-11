import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { viteCommonjs } from '@originjs/vite-plugin-commonjs';
import { resolve } from 'path';
import { viteDicomParserPatch } from './src/renderer/utils/viteDicomParserPatch';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [
      viteDicomParserPatch(), // 修补 DICOM 解析器的私有序列容错
      react(),
      viteCommonjs(), // 处理 dicom-parser 的 CommonJS 格式
    ],

    root: './src/renderer',
    base: './',

    // Cornerstone3D 依赖优化配置
    optimizeDeps: {
      // 排除 Cornerstone 图像加载器（避免预构建问题）
      exclude: ['@cornerstonejs/dicom-image-loader'],
      // 包含 dicom-parser（强制预构建转换）
      include: ['dicom-parser'],
    },

    // Web Worker 配置
    worker: {
      format: 'es', // Worker 使用 ES 模块格式
    },

    build: {
      outDir: '../../dist/renderer',
      emptyOutDir: false,
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'src/renderer/index.html')
        },
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom'],
            zustand: ['zustand'],
            cornerstone: ['@cornerstonejs/core', '@cornerstonejs/tools'],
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
