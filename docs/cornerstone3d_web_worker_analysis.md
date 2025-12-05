# Cornerstone3D Web Worker 模块加载机制分析

**作者**: 幽浮喵 (m2)
**日期**: 2025-12-05
**基于版本**: Cornerstone3D v4.12.6

---

## 📋 目录

1. [概述](#1-概述)
2. [Worker 架构设计](#2-worker-架构设计)
3. [peerImport 双轨机制](#3-peerimport-双轨机制)
4. [WASM 模块加载详解](#4-wasm-模块加载详解)
5. [Comlink 通信机制](#5-comlink-通信机制)
6. [最佳实践](#6-最佳实践)

---

## 1. 概述

### 1.1 为什么需要 Web Worker？

Cornerstone3D 使用 Web Worker 来处理以下计算密集型任务：

| 任务类型 | Worker | 原因 |
|----------|--------|------|
| DICOM 图像解码 | decodeImageFrameWorker | 解码 JPEG2000/JPEG-LS 等压缩格式 |
| 分割表示转换 | polySegConverters | Labelmap ↔ Contour ↔ Surface 转换 |
| 标签映射插值 | interpolationWorker | 切片间智能填充 |

使用 Worker 可以避免主线程阻塞，保持 UI 响应性。

### 1.2 关键文件位置

```
cornerstone3D/
├── packages/core/src/webWorkerManager/
│   └── webWorkerManager.ts           # Worker 管理器
├── packages/dicom-image-loader/src/webWorker/
│   └── decodeTask.ts                 # 图像解码 Worker
├── packages/polymorphic-segmentation/src/workers/
│   └── polySegConverters.js          # 分割转换 Worker
└── packages/labelmap-interpolation/src/workers/
    └── interpolationWorker.js        # 插值 Worker
```

---

## 2. Worker 架构设计

### 2.1 整体架构

```mermaid
graph TB
    subgraph "主线程 Main Thread"
        A[渲染引擎 RenderingEngine]
        B[工具管理器 ToolManager]
        C[Worker 管理器 WebWorkerManager]
    end

    subgraph "Worker 线程池"
        D[decodeWorker #1]
        E[decodeWorker #2]
        F[polySegWorker]
        G[interpolationWorker]
    end

    C --> |Comlink| D
    C --> |Comlink| E
    C --> |Comlink| F
    C --> |Comlink| G

    A --> C
    B --> C
```

### 2.2 WebWorkerManager 核心逻辑

**文件**: `packages/core/src/webWorkerManager/webWorkerManager.ts`

```typescript
class CentralizedWebWorkerManager {
  private workers: Map<string, Worker[]>;
  private taskQueues: Map<string, TaskQueue>;

  // 注册 Worker
  registerWorker(name: string, workerFn: () => Worker, options: WorkerOptions) {
    // ...
  }

  // 执行任务
  executeTask(workerName: string, methodName: string, args: any[], callbacks?: any[]) {
    // 从池中获取可用 Worker
    // 使用 Comlink 调用 Worker 方法
    // 返回 Promise
  }
}
```

---

## 3. peerImport 双轨机制

### 3.1 关键发现：主线程与 Worker 的 peerImport 是独立的！

这是理解 Cornerstone3D 模块加载的核心要点：

| 位置 | peerImport 实现 | 用途 |
|------|-----------------|------|
| **主线程** | `config.peerImport` | 加载 UI 相关模块（如 dicom-microscopy-viewer） |
| **polySegWorker** | 内置函数 | 加载 `@icr/polyseg-wasm` |
| **interpolationWorker** | 内置函数 | 加载 `itk-wasm` 系列 |

### 3.2 主线程 peerImport

**定义位置**: `packages/core/src/init.ts:48-53, 273-275`

```typescript
// 默认配置
const defaultConfig: Cornerstone3DConfig = {
  peerImport: (moduleId) => null, // 默认返回 null
};

// 导出的函数
async function peerImport(moduleId: string) {
  return config.peerImport(moduleId);
}
```

**调用位置**: `packages/core/src/RenderingEngine/WSIViewport.ts:510-512`

```typescript
public static getDicomMicroscopyViewer = async () => {
  return peerImport('dicom-microscopy-viewer');
};
```

### 3.3 Worker 内置 peerImport

**polySegConverters.js 中的实现**:

```javascript
// packages/polymorphic-segmentation/src/workers/polySegConverters.js:20-29

async function peerImport(moduleId) {
  try {
    if (moduleId === '@icr/polyseg-wasm') {
      return import('@icr/polyseg-wasm');
    }
  } catch (error) {
    console.warn('Error importing module:', error);
    return null;
  }
}
```

**interpolationWorker.js 中的实现**:

```javascript
// packages/labelmap-interpolation/src/workers/interpolationWorker.js:10-24

async function peerImport(moduleId) {
  try {
    switch (moduleId) {
      case 'itk-wasm':
        return import('itk-wasm');
      case '@itk-wasm/morphological-contour-interpolation':
        return import('@itk-wasm/morphological-contour-interpolation');
      default:
        throw new Error(`Unknown module ID: ${moduleId}`);
    }
  } catch (error) {
    console.warn(`Error importing ${moduleId}:`, error);
    return null;
  }
}
```

### 3.4 设计意图分析

**为什么 Worker 不使用主线程的 peerImport？**

1. **Worker 隔离性**：Worker 运行在独立上下文，无法访问主线程的 `config` 对象
2. **打包工具限制**：Worker 代码需要独立打包，动态导入需要在编译时确定
3. **简化依赖**：Worker 只需要知道自己用到的模块，无需完整的配置系统

**模块归属**：

| 模块 | 归属 | 原因 |
|------|------|------|
| `dicom-microscopy-viewer` | 主线程 | UI 组件，需要 DOM |
| `@icr/polyseg-wasm` | Worker | 计算密集型，无 DOM 依赖 |
| `itk-wasm` 系列 | Worker | 计算密集型，无 DOM 依赖 |
| `@kitware/vtk.js` | 两者都用 | 硬依赖，静态导入 |

---

## 4. WASM 模块加载详解

### 4.1 WASM 加载模式

Cornerstone3D 中的 WASM 模块使用 Emscripten 编译，遵循以下加载模式：

```javascript
// 典型的 WASM 加载模式
import wasmFactory from 'some-wasm-module/wasmjs';
const wasmUrl = new URL('some-wasm-module/wasm', import.meta.url);

const module = wasmFactory({
  locateFile: (filename) => {
    if (filename.endsWith('.wasm')) {
      return wasmUrl.toString();
    }
    return filename;
  },
});
```

### 4.2 CODEC 包结构

以 `@cornerstonejs/codec-openjpeg` 为例：

```
@cornerstonejs/codec-openjpeg/
├── dist/
│   ├── openjpegjs.js           # 主入口（含解码器）
│   ├── openjpegwasm.wasm       # WASM 二进制
│   ├── openjpegwasm.js         # WASM 胶水代码
│   ├── openjpegjs_decode.js    # 解码专用入口
│   ├── openjpegwasm_decode.wasm
│   └── openjpegwasm_decode.js
└── package.json
```

**exports 配置**：

```json
{
  "exports": {
    ".": "./dist/openjpegjs.js",
    "./wasm": "./dist/openjpegwasm.wasm",
    "./wasmjs": "./dist/openjpegwasm.js",
    "./decode": "./dist/openjpegjs_decode.js",
    "./decodewasm": "./dist/openjpegwasm_decode.wasm",
    "./decodewasmjs": "./dist/openjpegwasm_decode.js"
  }
}
```

### 4.3 WASM 加载示例

**JPEG2000 解码器** (`packages/dicom-image-loader/src/codecs/decodeJPEG2000.ts`):

```typescript
import openJpegFactory from '@cornerstonejs/codec-openjpeg/decodewasmjs';

const openjpegWasm = new URL(
  '@cornerstonejs/codec-openjpeg/decodewasm',
  import.meta.url
);

const openJpegModule = openJpegFactory({
  locateFile: (f) => {
    if (f.endsWith('.wasm')) {
      return openjpegWasm.toString();
    }
    return f;
  },
});
```

### 4.4 Vite 对 WASM 的处理

**问题**：Vite 的 `import.meta.url` 处理在预构建阶段有 bug

**解决**：
```typescript
// vite.config.ts
export default defineConfig({
  assetsInclude: ['**/*.wasm'],
  optimizeDeps: {
    exclude: ['@cornerstonejs/dicom-image-loader'], // 排除含 WASM 的包
  },
});
```

---

## 5. Comlink 通信机制

### 5.1 Comlink 简介

[Comlink](https://github.com/GoogleChromeLabs/comlink) 是 Google 开发的库，简化了 Worker 通信：

```typescript
// 传统方式
worker.postMessage({ type: 'calculate', data: [1, 2, 3] });
worker.onmessage = (e) => console.log(e.data);

// Comlink 方式
const api = Comlink.wrap(worker);
const result = await api.calculate([1, 2, 3]);
```

### 5.2 Cornerstone3D 中的使用

**Worker 端** (`polySegConverters.js`):

```javascript
import { expose } from 'comlink';

const polySegConverters = {
  async convertLabelmapToSurface(args, ...callbacks) {
    // ...
  },
  async convertContourToSurface(args, ...callbacks) {
    // ...
  },
};

expose(polySegConverters); // 暴露给主线程
```

**主线程端** (WebWorkerManager):

```typescript
import { wrap } from 'comlink';

const worker = new Worker(new URL('./polySegConverters.js', import.meta.url));
const api = wrap(worker);

// 调用 Worker 方法
const result = await api.convertLabelmapToSurface(args, progressCallback);
```

### 5.3 回调函数传递

Comlink 支持传递回调函数（通过 `proxy`）：

```typescript
import { wrap, proxy } from 'comlink';

const progressCallback = proxy((progress) => {
  console.log(`进度: ${progress * 100}%`);
});

await api.convertLabelmapToSurface(args, progressCallback);
```

---

## 6. 最佳实践

### 6.1 Worker 配置清单

```typescript
// vite.config.ts
worker: {
  format: 'es', // 使用 ES 模块格式

  rollupOptions: {
    external: [
      // 排除 Worker 中的 peerImport 模块
      '@icr/polyseg-wasm',
      'itk-wasm',
      '@itk-wasm/morphological-contour-interpolation',
    ],
  },
},
```

### 6.2 主线程 peerImport 配置

```typescript
// 只需配置主线程使用的模块
async function peerImport(moduleId: string): Promise<any> {
  if (moduleId === 'dicom-microscopy-viewer') {
    return import('dicom-microscopy-viewer');
  }
  // 不需要配置 Worker 中的模块！
  return null;
}
```

### 6.3 调试技巧

**1. 检查 Worker 加载状态**:

```typescript
// 在浏览器控制台
// Chrome DevTools → Sources → Threads → 查看 Worker 线程
```

**2. 监控 Worker 通信**:

```typescript
// 拦截 postMessage
const originalPostMessage = Worker.prototype.postMessage;
Worker.prototype.postMessage = function(...args) {
  console.log('[Worker Message]', args);
  return originalPostMessage.apply(this, args);
};
```

**3. 检查 WASM 加载**:

```typescript
// Network 面板筛选 .wasm 文件
// 确认 WASM 文件正确加载（200 状态码）
```

### 6.4 常见问题

| 问题 | 原因 | 解决 |
|------|------|------|
| Worker 中 import 失败 | 模块未安装或路径错误 | 确认依赖已安装 |
| WASM 404 | 文件未正确打包 | 添加 `assetsInclude: ['**/*.wasm']` |
| Comlink TypeError | 回调未用 proxy 包装 | 使用 `proxy(callback)` |
| Worker 内存泄漏 | Worker 未正确销毁 | 调用 `worker.terminate()` |

---

## 总结

### 关键要点

1. **peerImport 是双轨制**：主线程和 Worker 各有独立实现
2. **Worker peerImport 已内置**：无需在主线程配置 WASM 模块
3. **WASM 需要特殊处理**：Vite 中需要排除预构建 + 资源包含
4. **Comlink 简化通信**：RPC 风格调用，支持回调传递

### 决策树

```
需要加载什么模块？
│
├── dicom-microscopy-viewer → 配置主线程 peerImport
│
├── @icr/polyseg-wasm → Worker 已内置，只需:
│   ├── npm install @icr/polyseg-wasm
│   └── vite.config: rollupOptions.external
│
├── itk-wasm 系列 → Worker 已内置，只需:
│   ├── npm install itk-wasm @itk-wasm/...
│   └── vite.config: optimizeDeps.exclude
│
└── @kitware/vtk.js → 硬依赖，自动安装，无需配置
```

---

**文档版本**: v1.0
**最后更新**: 2025-12-05
