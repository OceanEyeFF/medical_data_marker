# Cornerstone3D + Vite + Electron 集成指南

**作者**: 幽浮喵 (m2)
**日期**: 2025-12-05
**适用版本**: Cornerstone3D v4.12.6, Vite 5.x, Electron 39.x

---

## 📋 目录

1. [概述](#1-概述)
2. [基础配置](#2-基础配置)
3. [高级配置](#3-高级配置)
4. [Electron 特殊处理](#4-electron-特殊处理)
5. [peerImport 配置](#5-peerimport-配置)
6. [常见问题排查](#6-常见问题排查)
7. [完整配置模板](#7-完整配置模板)

---

## 1. 概述

### 1.1 技术栈组合

| 组件 | 版本 | 用途 |
|------|------|------|
| Cornerstone3D | 4.12.6 | 医学影像渲染核心 |
| Vite | 5.x | 现代前端构建工具 |
| Electron | 39.x | 桌面应用框架 |
| React | 18.x | UI 框架 |

### 1.2 集成难点

Cornerstone3D 与 Vite 集成时存在以下挑战：

1. **CommonJS 依赖**：`dicom-parser` 使用 CommonJS 格式
2. **WASM 模块**：多个 CODEC 包使用 WebAssembly
3. **Web Worker**：图像解码在 Worker 中执行
4. **Peer Dependencies**：部分模块需要延迟加载

---

## 2. 基础配置

### 2.1 必需依赖

```bash
# 核心依赖
npm install @cornerstonejs/core @cornerstonejs/tools @cornerstonejs/dicom-image-loader

# DICOM 相关
npm install dicom-parser dcmjs dicomweb-client

# Vite 插件
npm install -D @originjs/vite-plugin-commonjs
```

### 2.2 基础 vite.config.ts

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteCommonjs } from '@originjs/vite-plugin-commonjs';

export default defineConfig({
  plugins: [
    react(),
    viteCommonjs(), // 处理 dicom-parser 的 CommonJS 格式
  ],

  optimizeDeps: {
    // 排除 Cornerstone 图像加载器（避免预构建问题）
    exclude: ['@cornerstonejs/dicom-image-loader'],
    // 包含 dicom-parser（强制预构建转换）
    include: ['dicom-parser'],
  },

  worker: {
    format: 'es', // Worker 使用 ES 模块格式
  },
});
```

### 2.3 配置要点说明

| 配置项 | 作用 | 必要性 |
|--------|------|--------|
| `viteCommonjs()` | 将 CommonJS 转换为 ESM | ✅ 必需 |
| `optimizeDeps.exclude` | 避免 Vite 预构建大型包 | ✅ 必需 |
| `optimizeDeps.include` | 强制预构建 CJS 依赖 | ✅ 必需 |
| `worker.format: 'es'` | Worker 使用 ES 模块 | ✅ 必需 |

---

## 3. 高级配置

### 3.1 启用 PolySeg（多态分割）

```bash
npm install @cornerstonejs/polymorphic-segmentation
```

```typescript
// vite.config.ts
export default defineConfig({
  assetsInclude: ['**/*.wasm'], // 包含 WASM 文件

  plugins: [
    react(),
    viteCommonjs(),
  ],

  optimizeDeps: {
    exclude: [
      '@cornerstonejs/dicom-image-loader',
      '@cornerstonejs/polymorphic-segmentation', // 新增
    ],
    include: ['dicom-parser'],
  },

  worker: {
    format: 'es',
    rollupOptions: {
      external: ['@icr/polyseg-wasm'], // 避免 Rollup 警告
    },
  },
});
```

**初始化代码**：
```typescript
import * as polySeg from '@cornerstonejs/polymorphic-segmentation';
import { init as csToolsInit } from '@cornerstonejs/tools';

await csToolsInit({
  addons: {
    polySeg,
  },
});
```

### 3.2 启用 Labelmap Interpolation（标签插值）

```bash
npm install @cornerstonejs/labelmap-interpolation
```

```typescript
// vite.config.ts
export default defineConfig({
  assetsInclude: ['**/*.wasm'],

  plugins: [
    react(),
    viteCommonjs(),
  ],

  optimizeDeps: {
    exclude: [
      '@cornerstonejs/dicom-image-loader',
      '@cornerstonejs/polymorphic-segmentation',
      '@cornerstonejs/labelmap-interpolation', // 新增
    ],
    include: ['dicom-parser'],
  },

  worker: {
    format: 'es',
  },
});
```

---

## 4. Electron 特殊处理

### 4.1 渲染进程配置

Electron 渲染进程中使用 Cornerstone3D 需要注意：

```typescript
// vite.config.ts (Electron 渲染进程)
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteCommonjs } from '@originjs/vite-plugin-commonjs';
import { resolve } from 'path';

export default defineConfig({
  plugins: [
    react(),
    viteCommonjs(),
  ],

  root: './src/renderer',
  base: './', // Electron 中使用相对路径

  optimizeDeps: {
    exclude: ['@cornerstonejs/dicom-image-loader'],
    include: ['dicom-parser'],
  },

  worker: {
    format: 'es',
  },

  build: {
    outDir: '../../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'src/renderer/index.html'),
      },
    },
  },

  resolve: {
    alias: {
      '@': resolve(__dirname, 'src/renderer'),
    },
  },
});
```

### 4.2 预加载脚本注意事项

Cornerstone3D 需要在渲染进程中运行，不要在预加载脚本中初始化：

```typescript
// ❌ 错误：不要在 preload 中导入
// import { init } from '@cornerstonejs/core';

// ✅ 正确：在渲染进程中初始化
// src/renderer/utils/initCornerstone.ts
import { init as csRenderInit } from '@cornerstonejs/core';
import { init as csToolsInit } from '@cornerstonejs/tools';

export async function initCornerstone() {
  await csRenderInit({
    peerImport, // 自定义模块加载器
  });
  await csToolsInit();
}
```

### 4.3 文件系统访问

Electron 中可以直接访问本地文件，配置本地 DICOM 加载：

```typescript
// 通过 IPC 读取本地 DICOM 文件
const fileBuffer = await window.electron.readFile(dicomPath);
const blob = new Blob([fileBuffer]);
const imageId = cornerstoneDICOMImageLoader.wadouri.fileManager.add(blob);
```

---

## 5. peerImport 配置

### 5.1 理解 peerImport 机制

`peerImport` 是 Cornerstone3D 的延迟加载机制，用于：
- 加载可选的大型模块
- 解决打包工具对 peer dependencies 的处理问题
- 支持按需加载减少初始包体积

### 5.2 主线程 peerImport 配置

```typescript
// src/renderer/utils/peerImport.ts

/**
 * 通用 peerImport 实现
 * 支持 Cornerstone3D 所有已知的 peer dependencies
 */
export async function peerImport(moduleId: string): Promise<any> {
  const moduleLoaders: Record<string, () => Promise<any>> = {
    // 显微镜切片查看器（如果需要）
    'dicom-microscopy-viewer': async () => {
      try {
        return await import('dicom-microscopy-viewer');
      } catch {
        console.warn('[peerImport] dicom-microscopy-viewer 未安装');
        return null;
      }
    },
  };

  const loader = moduleLoaders[moduleId];

  if (loader) {
    try {
      return await loader();
    } catch (error) {
      console.error(`[peerImport] 加载模块 "${moduleId}" 失败:`, error);
      return null;
    }
  }

  // 未知模块返回 null
  console.warn(`[peerImport] 未知模块: ${moduleId}`);
  return null;
}
```

### 5.3 初始化时注入

```typescript
// src/renderer/utils/initCornerstone.ts
import { init as csRenderInit } from '@cornerstonejs/core';
import { peerImport } from './peerImport';

export async function initCornerstone() {
  await csRenderInit({
    peerImport, // 注入自定义加载器
  });
}
```

### 5.4 Worker 中的 peerImport

**重要**：Worker 中的 `peerImport` 是独立实现的，不使用主线程的配置！

```javascript
// Cornerstone 内部 Worker 实现（参考）
// packages/polymorphic-segmentation/src/workers/polySegConverters.js

async function peerImport(moduleId) {
  if (moduleId === '@icr/polyseg-wasm') {
    return import('@icr/polyseg-wasm');
  }
  return null;
}
```

这意味着：
- ✅ 主线程 `peerImport` 用于 `dicom-microscopy-viewer` 等
- ✅ Worker 内部已自带 `@icr/polyseg-wasm`、`itk-wasm` 的加载逻辑
- ❌ 不需要在主线程为 Worker 配置 WASM 模块加载

---

## 6. 常见问题排查

### 6.1 Rollup 警告：模块未包含在 bundle 中

**问题**：
```
(!) "xxx" is imported by "xxx", but could not be resolved
```

**解决**：
```typescript
worker: {
  format: 'es',
  rollupOptions: {
    external: ['@icr/polyseg-wasm', 'itk-wasm'],
  },
},
```

### 6.2 路径解析错误

**问题**：
```
No known conditions for "./types" specifier in "@cornerstonejs/core" package
```

**解决**：
```typescript
resolve: {
  alias: {
    '@cornerstonejs/core': fileURLToPath(
      new URL('node_modules/@cornerstonejs/core/dist/esm', import.meta.url)
    ),
  },
},
```

### 6.3 工具名称被混淆

**问题**：LengthTool 注册后变成 "FE"

**解决**：
```typescript
build: {
  minify: false, // 禁用混淆
}
```

### 6.4 图像加载卡住

**问题**：`await viewport.setStack(stack)` 一直 pending

**原因**：`dicom-parser` CommonJS 转换失败

**解决**：确保配置了 `viteCommonjs()` 插件

### 6.5 WASM 加载失败

**问题**：CODEC WASM 文件 404

**解决**：
```typescript
assetsInclude: ['**/*.wasm'],
```

---

## 7. 完整配置模板

### 7.1 基础版（无高级分割功能）

```typescript
// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteCommonjs } from '@originjs/vite-plugin-commonjs';
import { resolve } from 'path';

export default defineConfig({
  plugins: [
    react(),
    viteCommonjs(),
  ],

  root: './src/renderer',
  base: './',

  optimizeDeps: {
    exclude: ['@cornerstonejs/dicom-image-loader'],
    include: ['dicom-parser'],
  },

  worker: {
    format: 'es',
  },

  build: {
    outDir: '../../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'src/renderer/index.html'),
      },
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          cornerstone: ['@cornerstonejs/core', '@cornerstonejs/tools'],
        },
      },
    },
  },

  resolve: {
    alias: {
      '@': resolve(__dirname, 'src/renderer'),
      '@main': resolve(__dirname, 'src/main'),
      '@preload': resolve(__dirname, 'src/preload'),
      '@types': resolve(__dirname, 'src/types'),
    },
  },

  server: {
    port: 5173,
    strictPort: true,
    host: true,
  },
});
```

### 7.2 完整版（含所有高级功能）

```typescript
// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteCommonjs } from '@originjs/vite-plugin-commonjs';
import { resolve } from 'path';

export default defineConfig({
  assetsInclude: ['**/*.wasm'], // WASM 支持

  plugins: [
    react(),
    viteCommonjs(),
  ],

  root: './src/renderer',
  base: './',

  optimizeDeps: {
    exclude: [
      '@cornerstonejs/dicom-image-loader',
      '@cornerstonejs/polymorphic-segmentation',
      '@cornerstonejs/labelmap-interpolation',
    ],
    include: ['dicom-parser'],
  },

  worker: {
    format: 'es',
    rollupOptions: {
      external: [
        '@icr/polyseg-wasm',
        'itk-wasm',
        '@itk-wasm/morphological-contour-interpolation',
      ],
    },
  },

  build: {
    outDir: '../../dist',
    emptyOutDir: true,
    // minify: false, // 如需调试工具名称问题可取消注释
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'src/renderer/index.html'),
      },
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          cornerstone: ['@cornerstonejs/core', '@cornerstonejs/tools'],
        },
      },
    },
  },

  resolve: {
    alias: {
      '@': resolve(__dirname, 'src/renderer'),
      '@main': resolve(__dirname, 'src/main'),
      '@preload': resolve(__dirname, 'src/preload'),
      '@types': resolve(__dirname, 'src/types'),
    },
  },

  server: {
    port: 5173,
    strictPort: true,
    host: true,
  },
});
```

---

## 参考资源

- [Cornerstone3D 官方文档](https://docs.cornerstonejs.org/)
- [vite-react-cornerstone3d 示例](https://github.com/cornerstonejs/vite-react-cornerstone3d)
- [Vite 官方文档](https://vitejs.dev/)
- [Electron + Vite 指南](https://electron-vite.org/)

---

**文档版本**: v1.0
**最后更新**: 2025-12-05
