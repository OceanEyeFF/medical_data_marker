# medical_data_marker 项目配置修复清单

**作者**: 幽浮喵 (m2)
**日期**: 2025-12-05
**项目**: medical_data_marker

---

## 📋 概述

本文档列出当前项目与 Cornerstone3D 官方推荐配置的差异，以及需要修复的具体内容。

---

## 🔍 当前配置 vs 推荐配置对比

### vite.config.ts 对比

| 配置项 | 当前值 | 推荐值 | 优先级 |
|--------|--------|--------|--------|
| `viteCommonjs()` 插件 | ❌ 缺失 | ✅ 需要添加 | P0 |
| `optimizeDeps.exclude` | `['decodeImageFrameWorker.js']` | `['@cornerstonejs/dicom-image-loader']` | P0 |
| `optimizeDeps.include` | ❌ 缺失 | `['dicom-parser']` | P0 |
| `worker.format` | ❌ 缺失 | `'es'` | P1 |
| `assetsInclude` | ❌ 缺失 | `['**/*.wasm']` | P2 |

### package.json 对比

| 依赖 | 当前版本 | 推荐 | 状态 |
|------|----------|------|------|
| `@originjs/vite-plugin-commonjs` | ❌ 缺失 | `^1.0.3` | 需安装 |
| `@cornerstonejs/core` | `^4.12.6` | ✅ OK | - |
| `@cornerstonejs/tools` | `^4.12.6` | ✅ OK | - |
| `@cornerstonejs/dicom-image-loader` | `^4.12.6` | ✅ OK | - |
| `dicom-parser` | `^1.8.21` | ✅ OK | - |

---

## 🔧 修复步骤

### 步骤 1：安装缺失依赖

```bash
npm install -D @originjs/vite-plugin-commonjs
```

### 步骤 2：修改 vite.config.ts

**文件**: `/home/oceaneye/gitee/medical_data_marker/vite.config.ts`

#### 修改 1：添加 viteCommonjs 插件导入

```typescript
// 在文件顶部添加
import { viteCommonjs } from '@originjs/vite-plugin-commonjs';
```

#### 修改 2：更新 plugins 数组

```typescript
// 修改前
plugins: [react()],

// 修改后
plugins: [
  react(),
  viteCommonjs(), // 处理 dicom-parser 的 CommonJS 格式
],
```

#### 修改 3：更新 optimizeDeps 配置

```typescript
// 修改前
optimizeDeps: {
  exclude: [
    'decodeImageFrameWorker.js',
  ]
},

// 修改后
optimizeDeps: {
  exclude: ['@cornerstonejs/dicom-image-loader'],
  include: ['dicom-parser'],
},
```

#### 修改 4：添加 worker 配置

```typescript
// 在 return 对象中添加
worker: {
  format: 'es',
},
```

### 步骤 3（可选）：启用 WASM 支持

如果需要使用 PolySeg 或 Labelmap Interpolation：

```typescript
// 在 defineConfig 返回值的最外层添加
assetsInclude: ['**/*.wasm'],
```

---

## 📄 完整修复后的 vite.config.ts

```typescript
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { viteCommonjs } from '@originjs/vite-plugin-commonjs';
import { resolve } from 'path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [
      react(),
      viteCommonjs(), // 处理 dicom-parser 的 CommonJS 格式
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
```

---

## 📁 新增文件清单

### 1. peerImport 工具函数

**路径**: `src/renderer/utils/peerImport.ts`

```typescript
/**
 * Cornerstone3D peerImport 实现
 * 用于延迟加载可选的 peer dependencies
 */
export async function peerImport(moduleId: string): Promise<any> {
  const moduleLoaders: Record<string, () => Promise<any>> = {
    // 显微镜切片查看器（如果需要 WSI 功能）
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

  console.warn(`[peerImport] 未知模块: ${moduleId}`);
  return null;
}
```

### 2. Cornerstone 初始化工具函数

**路径**: `src/renderer/utils/initCornerstone.ts`

```typescript
import { init as csRenderInit } from '@cornerstonejs/core';
import { init as csToolsInit } from '@cornerstonejs/tools';
import cornerstoneDICOMImageLoader from '@cornerstonejs/dicom-image-loader';
import { peerImport } from './peerImport';

/**
 * 初始化 Cornerstone3D 核心和工具
 */
export async function initCornerstone(): Promise<void> {
  // 初始化渲染引擎
  await csRenderInit({
    peerImport,
  });

  // 初始化工具库
  await csToolsInit();

  // 初始化 DICOM 图像加载器
  cornerstoneDICOMImageLoader.init();

  console.log('[initCornerstone] Cornerstone3D 初始化完成');
}

/**
 * 检查 Cornerstone3D 是否已初始化
 */
export function isCornerstoneInitialized(): boolean {
  try {
    const { isCornerstoneInitialized } = require('@cornerstonejs/core');
    return isCornerstoneInitialized();
  } catch {
    return false;
  }
}
```

---

## ✅ 验证清单

修复完成后，请按以下步骤验证：

### 1. 编译检查

```bash
npm run build
```

预期：无错误，无警告

### 2. 开发服务器启动

```bash
npm run dev
```

预期：Vite 服务正常启动，无 CommonJS 相关错误

### 3. DICOM 图像加载测试

```typescript
// 在渲染进程中测试
import { initCornerstone } from '@/utils/initCornerstone';

await initCornerstone();
// 应打印: [initCornerstone] Cornerstone3D 初始化完成
```

### 4. 常见错误排查

| 错误信息 | 可能原因 | 解决方案 |
|----------|----------|----------|
| `Cannot use import statement outside a module` | dicom-parser CommonJS 问题 | 确认 viteCommonjs 已配置 |
| `Cannot resolve '@cornerstonejs/dicom-image-loader'` | 预构建问题 | 检查 optimizeDeps.exclude |
| `Worker format error` | Worker 格式问题 | 确认 worker.format: 'es' |

---

## 📝 后续建议

1. **暂不启用高级功能**：PolySeg、Labelmap Interpolation 等功能可在基础功能稳定后再添加
2. **版本锁定**：建议锁定 Cornerstone3D 相关包版本，避免升级带来的兼容问题
3. **测试覆盖**：为 initCornerstone 函数添加单元测试

---

**文档版本**: v1.0
**最后更新**: 2025-12-05
