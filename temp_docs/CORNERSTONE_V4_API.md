# Cornerstone3D v4 API 架构分析

## 通过实际代码验证的API结构

基于对 `node_modules/@cornerstonejs/*` 源代码的分析。

## 模块导出结构

### 1. @cornerstonejs/core

**主要导出：**
```typescript
import {
  RenderingEngine,      // 渲染引擎
  Enums,               // 枚举常量
  cache,               // ⭐ 图像缓存实例 (默认导出 + 命名导出)
  init,                // 初始化函数
  Enums,               // 枚举
  // ... 其他
} from '@cornerstonejs/core';
```

**cache 详细信息：**
- 位置：`node_modules/@cornerstonejs/core/dist/esm/cache/cache.js`
- 导出方式：`export default cache; export { Cache, cache };`
- 类型：`Cache` 类实例
- 功能：管理图像缓存、图像加载状态

**示例用法：**
```typescript
import { cache } from '@cornerstonejs/core';

// 检查图像是否在缓存中
const cachedImage = cache.getImage('dicomfile:0');
if (cachedImage) {
  console.log('图像已缓存:', cachedImage.rows, cachedImage.columns);
}
```

### 2. @cornerstonejs/dicom-image-loader

**主要导出：**
```typescript
import cornerstoneDICOMImageLoader from '@cornerstonejs/dicom-image-loader';

// WADO URI 支持
const { wadouri } = cornerstoneDICOMImageLoader;

// 加载图像
import { loadImage } from '@cornerstonejs/dicom-image-loader/imageLoader/wadouri/loadImage';
```

**功能：**
- 提供WADO URI和WADO RS加载器
- 处理DICOM文件解析
- 支持 `wadouri:`, `wadors:`, `dicomfile:` 等协议

### 3. @cornerstonejs/tools

**主要导出：**
```typescript
import {
  init,                           // 初始化工具系统
  addTool,                        // 添加工具
  removeTool,                     // 移除工具
  ToolGroupManager,              // 工具组管理
  // 各种交互工具...
  ZoomTool,
  PanTool,
  WindowLevelTool,
  // ... 100+ 工具
} from '@cornerstonejs/tools';
```

**注意：tools 包不导出 cache 或 loadImage**

## 正确的导入方式总结

### ✅ 正确的导入

```typescript
// ✅ 从 core 导入 cache
import { cache } from '@cornerstonejs/core';

// ✅ 从 dicom-image-loader 导入加载器
import cornerstoneDICOMImageLoader from '@cornerstonejs/dicom-image-loader';

// ✅ 从 core 导入渲染引擎
import { RenderingEngine } from '@cornerstonejs/core';
```

### ❌ 错误的导入

```typescript
// ❌ 错误：cache不在tools中
import { cache } from '@cornerstonejs/tools';

// ❌ 错误：loadImage不在core中
import { loadImage } from '@cornerstonejs/core';

// ❌ 错误：Cornerstone3D v4中没有这个导出
import { cornerstoneTools } from '@cornerstonejs/core';
```

## DICOM 图像加载流程

### 1. 注册文件到 WADO URI fileManager

```typescript
import cornerstoneDICOMImageLoader from '@cornerstonejs/dicom-image-loader';

const blob = new Blob([fileData], { type: 'application/dicom' });
const imageId = cornerstoneDICOMImageLoader.wadouri.fileManager.add(blob);
// 返回格式: "dicomfile:0"
```

### 2. 通过 RenderingEngine 渲染

```typescript
import { RenderingEngine } from '@cornerstonejs/core';
import { Enums } from '@cornerstonejs/core';

const renderingEngine = new RenderingEngine('myEngine');

// 启用视窗
renderingEngine.enableElement({
  viewportId: 'myViewport',
  type: Enums.ViewportType.STACK,
  element: canvasElement,
});

// 获取视窗并设置图像栈
const viewport = renderingEngine.getViewport('myViewport');
viewport.setStack(['dicomfile:0']);

// 渲染
viewport.render();
```

### 3. 图像缓存管理

```typescript
import { cache } from '@cornerstonejs/core';

// 检查图像是否在缓存中
const cachedImage = cache.getImage('dicomfile:0');

// 获取所有已缓存的图像ID
const imageIds = cache.getImageIds();

// 清空缓存
cache.purgeCache();
```

## Cornerstone3D v4 架构特点

### 模块分离
- **core** - 基础渲染、缓存、配置
- **dicom-image-loader** - DICOM特定加载器
- **tools** - 交互工具、注释、分割

### 渲染模式
```typescript
// 在初始化时配置渲染模式
await csRenderInit({
  rendering: {
    useCPURendering: false,  // false=GPU, true=CPU
    renderingEngineMode: 'contextPool'
  }
});
```

### 全局状态
Cornerstone3D v4 采用全局单例模式：
- cache 是单例
- RenderingEngine 可以创建多个
- viewport 属于特定 RenderingEngine

## VMware 环境优化

### CPU 渲染模式
对于VMware虚拟机的软件渲染，建议：
```typescript
await csRenderInit({
  rendering: {
    useCPURendering: true,  // 强制CPU渲染，提高稳定性
    preferSizeOverAccuracy: false
  }
});
```

### WebGL 检查
```typescript
// 检查WebGL支持
const canvas = document.createElement('canvas');
const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
if (!gl) {
  console.warn('WebGL不支持，使用CPU渲染');
}
```

## 调试工具

### 全局暴露
在开发环境中，可以暴露API到全局：
```typescript
// 在cornerstoneInit.ts中
if (typeof window !== 'undefined') {
  (window as any).cache = cache;
  (window as any).cornerstoneWADOImageLoader = cornerstoneDICOMImageLoader;
}
```

### 控制台测试
```javascript
// 检查缓存状态
console.log('缓存图像:', window.cache.getImageIds());

// 检查WADO URI文件管理器
console.log('已注册文件:', cornerstoneWADOImageLoader.wadouri.fileManager._dict);
```

## 版本信息

当前项目使用的Cornerstone3D版本：
- `@cornerstonejs/core`: ^4.12.5
- `@cornerstonejs/dicom-image-loader`: ^4.12.5
- `@cornerstonejs/tools`: ^4.12.5

## 常见错误

### 1. Module has no exported member 'cache'
**错误：** `import { cache } from '@cornerstonejs/tools';`
**解决：** `import { cache } from '@cornerstonejs/core';`

### 2. Module has no exported member 'loadImage'
**错误：** `import { loadImage } from '@cornerstonejs/core';`
**解决：** `import { loadImage } from '@cornerstonejs/dicom-image-loader/imageLoader/wadouri/loadImage';`

### 3. dicomfile协议不识别
**可能原因：** WADO URI未正确初始化
**解决：** 确保调用了 `initializeCornerstone()` 函数

## 参考资料

- [Cornerstone3D 官方文档](https://www.cornerstonejs.org/)
- [API 参考](https://docs.cornerstonejs.org/)
- [GitHub 仓库](https://github.com/cornerstonejs/cornerstone)

---

**最后更新**: 2025-12-03
**验证方式**: 实际读取 node_modules 源代码
**可信度**: 高 (基于源码分析)
