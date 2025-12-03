# Cornerstone3D v4 API导入修复说明

## 问题描述

在修复TypeScript编译错误时，发现Cornerstone3D v4的API结构与预期不同。

## 错误信息

```
error TS2305: Module '"@cornerstonejs/core"' has no exported member 'loadImage'.
```

## 根本原因

Cornerstone3D v4重构了API结构：
- `cache` 位于 `@cornerstonejs/tools` 模块
- `loadImage` 也位于 `@cornerstonejs/tools` 模块
- 它们不再从 `@cornerstonejs/core` 导出

## 正确的导入方式

### 1. 渲染引擎和基础功能
```typescript
import { RenderingEngine, Enums } from '@cornerstonejs/core';
import { init as csRenderInit } from '@cornerstonejs/core';
```

### 2. 工具和缓存
```typescript
import { cache } from '@cornerstonejs/tools';
import { init as csToolsInit } from '@cornerstonejs/tools';
```

### 3. DICOM加载器
```typescript
import cornerstoneDICOMImageLoader from '@cornerstonejs/dicom-image-loader';
```

## 代码修复

### 修复前（错误）
```typescript
// ❌ 错误的导入
import { cache, loadImage } from '@cornerstonejs/core';

// ❌ 错误的导出
export { cache, loadImage };
```

### 修复后（正确）
```typescript
// ✅ 正确的导入
import { cache } from '@cornerstonejs/tools';

// ✅ 不再导出错误的API
// export { cache };  // 不需要导出，由使用方直接导入
```

## Cornerstone3D v4架构说明

### 模块分离
- `@cornerstonejs/core` - 核心渲染引擎
- `@cornerstonejs/tools` - 工具、缓存、图像加载
- `@cornerstonejs/dicom-image-loader` - DICOM特定加载器

### 最佳实践
1. **按需导入**：只导入需要的API
2. **避免全局暴露**：不要将内部API暴露到全局
3. **使用RenderingEngine**：通过viewport.render()进行渲染

## 测试脚本更新

旧的测试脚本依赖于全局API，新版本移除了这些依赖：

```javascript
// 旧版本（不推荐）
try {
  const image = await window.cache.getImage('dicomfile:0');
} catch (error) {}

// 新版本（推荐）
// 依赖应用内部的RenderingEngine和viewport
```

## 在DicomViewer中使用cache

```typescript
import { cache } from '@cornerstonejs/tools';

// 检查图像是否在缓存中
const cached = cache.getImage(imageId);
if (cached) {
  console.log('图像已缓存:', cached.rows, cached.columns);
}
```

## 总结

修复了Cornerstone3D v4 API导入错误，采用了正确的模块导入方式，确保TypeScript编译通过。
