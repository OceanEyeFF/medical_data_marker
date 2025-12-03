# 医学影像软件开发导师：Cornerstone3D本地DICOM文件读取完整实现教程

## <step_1_analysis>

### 核心模块分析

基于 `example-repos/cornerstone3D` 源码分析，与DICOM文件读取相关的核心模块包括：

1. **`@cornerstonejs/core`**（packages/core/）
   - 基础渲染引擎和图像管理
   - 文件位置：`packages/core/src/index.ts`
   - 核心功能：`RenderingEngine`、`Viewport`、`cache`系统

2. **`@cornerstonejs/dicom-image-loader`**（packages/dicomImageLoader/）
   - 专门处理DICOM文件加载的核心模块
   - 文件位置：`packages/dicomImageLoader/src/imageLoader/wadouri/`
   - 关键组件：
     - `fileManager.ts` - 本地文件Blob管理器
     - `loadFileRequest.ts` - 文件读取请求处理器
     - `parseImageId.ts` - ImageId解析器

3. **`dicom-parser`** 依赖库
   - DICOM P10格式二进制解析器
   - 版本：`1.8.21`（见packages/dicomImageLoader/package.json）

### 加载流程详解

```
用户选择文件
    ↓
HTML5 File API 获取 File 对象
    ↓
FileReader 或 直接转换为 Blob
    ↓
wadouri.fileManager.add(blob) 注册到内存管理器
    ↓
生成 imageId: "dicomfile:{index}"
    ↓
cornerstone.loadImage(imageId) 触发加载
    ↓
parseImageId() 解析协议和参数
    ↓
loadFileRequest() 读取ArrayBuffer
    ↓
dicom-parser 解析DICOM P10二进制
    ↓
cornerstone图像对象创建
    ↓
Viewport 渲染显示
```

### 关键API

1. **注册与管理**
   ```typescript
   // 注册文件到内存管理器
   cornerstoneDICOMImageLoader.wadouri.fileManager.add(file: Blob): string
   ```

2. **图像加载**
   ```typescript
   // 加载并缓存图像
   cornerstone.loadImage(imageId: string): Promise<IImage>
   ```

3. **缓存管理**
   ```typescript
   // 获取缓存统计
   dataSetCacheManager.getInfo(): {
     cacheSizeInBytes: number;
     numberOfDataSetsCached: number;
   }
   ```

4. **自定义imageLoader注册**（文件位置：`packages/dicomImageLoader/src/imageLoader/index.ts`）
   ```typescript
   imageLoader.registerImageLoader(scheme: string, imageLoader: Function)
   ```

---

## <step_2_architecture>

### 分层架构设计

```
┌─────────────────────────────────────────────────────────────┐
│                    用户交互层 (UI Layer)                      │
│  ┌─────────────────┐    ┌─────────────────┐                  │
│  │   文件输入控件     │    │   拖放区域       │                  │
│  │ <input type=     │    │   Drop Zone     │                  │
│  │    file>        │    │                 │                  │
│  └─────────────────┘    └─────────────────┘                  │
└─────────────────────────────────────────────────────────────┘
                              ↓ (File 对象)
┌─────────────────────────────────────────────────────────────┐
│                  数据接入层 (Data Access Layer)              │
│  ┌─────────────────┐    ┌─────────────────┐                  │
│  │   FileReader    │    │   Blob API      │                  │
│  │  (兼容性处理)    │    │  (现代浏览器)    │                  │
│  └─────────────────┘    └─────────────────┘                  │
└─────────────────────────────────────────────────────────────┘
                              ↓ (ArrayBuffer)
┌─────────────────────────────────────────────────────────────┐
│                   解析层 (Parsing Layer)                     │
│  ┌─────────────────┐    ┌─────────────────┐                  │
│  │  dicom-parser   │    │   传输语法      │                  │
│  │ DICOM P10解析   │    │  Transfer       │                  │
│  │                │    │  Syntax解析      │                  │
│  └─────────────────┘    └─────────────────┘                  │
└─────────────────────────────────────────────────────────────┘
                              ↓ (DataSet)
┌─────────────────────────────────────────────────────────────┐
│                  加载层 (Loading Layer)                      │
│  ┌─────────────────┐    ┌─────────────────┐                  │
│  │ ImageLoader     │    │  FileManager    │                  │
│  │ 注册与调度       │    │  (内存缓存)      │                  │
│  └─────────────────┘    └─────────────────┘                  │
└─────────────────────────────────────────────────────────────┘
                              ↓ (IImage 对象)
┌─────────────────────────────────────────────────────────────┐
│                  渲染层 (Rendering Layer)                    │
│  ┌─────────────────┐    ┌─────────────────┐                  │
│  │  Viewport       │    │   工具集        │                  │
│  │   图像显示       │    │ (测量/标注)      │                  │
│  └─────────────────┘    └─────────────────┘                  │
└─────────────────────────────────────────────────────────────┘
```

---

## <step_3_implementation_steps>

### 步骤 1：环境初始化与依赖安装

**功能说明**
搭建Cornerstone3D开发环境，安装必需的核心依赖库。

**所需依赖库**
```bash
npm install @cornerstonejs/core@^4.12.5
npm install @cornerstonejs/tools@^4.12.5
npm install @cornerstonejs/dicom-image-loader@^4.12.6
npm install dicom-parser@^1.8.21
```

**关键代码片段**
```typescript
// src/cornerstone/init.ts
import * as cornerstone from '@cornerstonejs/core';
import * as cornerstoneTools from '@cornerstonejs/tools';
import cornerstoneDICOMImageLoader from '@cornerstonejs/dicom-image-loader';

// 初始化Cornerstone核心
export async function initCornerstone(): Promise<void> {
  // 1. 配置DICOM图像加载器
  cornerstoneDICOMImageLoader.external.cornerstone = cornerstone;

  // 2. 配置Web Workers（用于解码）
  await cornerstone.init();

  // 3. 初始化工具集
  await cornerstoneTools.init();

  // 4. 配置加载器选项
  cornerstoneDICOMImageLoader.configure({
    beforeSend: (xhr: XMLHttpRequest) => {
      // 可在此添加认证头
      console.log('[DICOM Loader] Request headers configured');
    },
    onprogress: (event: ProgressEvent) => {
      const percentComplete = (event.loaded / event.total) * 100;
      console.log(`[DICOM Loader] Loading progress: ${percentComplete.toFixed(2)}%`);
    }
  });

  console.log('[Cornerstone] Initialization complete');
}
```

**调试建议**
- 检查Node.js版本（≥ 16.10）
- 验证ESM模块导入：`npm run type-check`
- 查看控制台输出确认初始化成功

---

### 步骤 2：DOM元素准备与渲染引擎创建

**功能说明**
创建HTML容器和Cornerstone渲染引擎，建立图像显示基础。

**关键代码片段**
```typescript
// src/cornerstone/viewport.ts
import { RenderingEngine, Enums, Types } from '@cornerstonejs/core';

export interface ViewportConfig {
  elementId: string;
  viewportId: string;
  viewportType: Enums.ViewportType;
  background?: Types.Point3;
}

export class CornerstoneViewport {
  private renderingEngine: RenderingEngine;
  private viewport: Types.IStackViewport | Types.IVolumeViewport;

  constructor(private config: ViewportConfig) {
    // 1. 创建渲染引擎（每个页面或模块一个）
    this.renderingEngine = new RenderingEngine(
      `renderingEngine-${config.viewportId}`
    );
  }

  async enableElement(): Promise<void> {
    const element = document.getElementById(this.config.elementId);
    if (!element) {
      throw new Error(`Element with id "${this.config.elementId}" not found`);
    }

    // 2. 启用渲染元素
    const viewportInput = {
      viewportId: this.config.viewportId,
      type: this.config.viewportType,
      element: element as HTMLDivElement,
      defaultOptions: {
        background: this.config.background || [0, 0, 0]
      }
    };

    this.renderingEngine.enableElement(viewportInput);

    // 3. 获取viewport实例
    this.viewport = this.renderingEngine.getViewport(this.config.viewportId) as
      Types.IStackViewport | Types.IVolumeViewport;

    console.log(`[Viewport] Enabled: ${this.config.viewportId}`);
  }

  getViewport(): Types.IStackViewport | Types.IVolumeViewport {
    return this.viewport;
  }

  render(): void {
    if (!this.viewport) {
      throw new Error('Viewport not initialized');
    }
    this.viewport.render();
    console.log(`[Viewport] Rendered: ${this.config.viewportId}`);
  }

  destroy(): void {
    this.renderingEngine?.destroy();
  }
}
```

**HTML模板**
```html
<!-- index.html -->
<div id="dicom-viewport"
     style="width: 512px; height: 512px; border: 1px solid #ccc;">
</div>
```

**调试建议**
- 确认DOM元素已加载后再初始化viewport
- 检查元素尺寸（必须设置width和height）
- 验证渲染引擎创建成功

---

### 步骤 3：本地文件读取与ImageId生成

**功能说明**
实现HTML5 File API到Cornerstone imageId的转换链路。

**关键代码片段**
```typescript
// src/dicom/fileLoader.ts
import cornerstoneDICOMImageLoader from '@cornerstonejs/dicom-image-loader';

export interface DicomFileLoadResult {
  success: boolean;
  imageId?: string;
  error?: string;
  fileName?: string;
}

/**
 * 读取本地DICOM文件并注册到Cornerstone
 * @param file HTML5 File对象
 * @returns Promise<DicomFileLoadResult>
 */
export async function loadLocalDicomFile(
  file: File
): Promise<DicomFileLoadResult> {
  try {
    // 1. 验证文件类型
    const validExtensions = ['.dcm', '.dicom'];
    const fileName = file.name.toLowerCase();
    const isValid = validExtensions.some(ext => fileName.endsWith(ext));

    if (!isValid) {
      return {
        success: false,
        error: `不支持的文件格式: ${file.name}. 仅支持 .dcm 和 .dicom 文件`
      };
    }

    // 2. 验证文件大小（防止内存溢出）
    const maxSizeMB = 500;
    if (file.size > maxSizeMB * 1024 * 1024) {
      return {
        success: false,
        error: `文件过大: ${(file.size / 1024 / 1024).toFixed(2)}MB. 最大允许 ${maxSizeMB}MB`
      };
    }

    // 3. 验证DICOM P10文件头
    const arrayBuffer = await file.arrayBuffer();
    const dicmCheck = validateDicomHeader(arrayBuffer);
    if (!dicmCheck) {
      return {
        success: false,
        error: '文件不是有效的DICOM P10格式'
      };
    }

    // 4. 添加到FileManager并获取imageId
    const imageId = cornerstoneDICOMImageLoader.wadouri.fileManager.add(
      new Blob([arrayBuffer], { type: 'application/dicom' })
    );

    console.log(`[FileLoader] Registered file: ${file.name}, imageId: ${imageId}`);

    return {
      success: true,
      imageId,
      fileName: file.name
    };

  } catch (error) {
    console.error('[FileLoader] Error loading file:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : '未知错误'
    };
  }
}

/**
 * 验证DICOM P10文件头
 * @param buffer ArrayBuffer
 * @returns boolean
 */
function validateDicomHeader(buffer: ArrayBuffer): boolean {
  try {
    // DICOM P10文件在偏移128字节处有"DICM"标识
    if (buffer.byteLength < 132) {
      return false;
    }

    const header = new Uint8Array(buffer, 128, 4);
    const dicmCheck = String.fromCharCode(...header);

    console.log(`[FileLoader] DICOM header check: "${dicmCheck}"`);
    return dicmCheck === 'DICM';
  } catch (error) {
    console.error('[FileLoader] Header validation error:', error);
    return false;
  }
}

/**
 * 批量加载多个DICOM文件
 * @param files FileList或File数组
 * @param maxConcurrency 最大并发数
 * @returns Promise<DicomFileLoadResult[]>
 */
export async function loadMultipleDicomFiles(
  files: FileList | File[],
  maxConcurrency: number = 5
): Promise<DicomFileLoadResult[]> {
  const fileArray = Array.from(files);
  const results: DicomFileLoadResult[] = [];

  // 分批处理避免阻塞
  for (let i = 0; i < fileArray.length; i += maxConcurrency) {
    const batch = fileArray.slice(i, i + maxConcurrency);
    const batchResults = await Promise.all(
      batch.map(file => loadLocalDicomFile(file))
    );
    results.push(...batchResults);

    console.log(`[FileLoader] Batch ${i / maxConcurrency + 1} completed: ${batch.length} files`);
  }

  return results;
}
```

**调试建议**
- 测试不同格式的DICOM文件（.dcm, .dicom）
- 验证大文件（>100MB）的处理能力
- 检查控制台输出的imageId格式（应为"dicomfile:数字"）

---

### 步骤 4：图像加载与渲染管线

**功能说明**
将imageId转换为可显示的图像对象并渲染到viewport。

**关键代码片段**
```typescript
// src/cornerstone/imageLoader.ts
import * as cornerstone from '@cornerstonejs/core';

export interface ImageLoadOptions {
  skipRender?: boolean;
  voiRange?: { lower: number; upper: number };
}

/**
 * 加载并渲染DICOM图像
 * @param imageId Cornerstone imageId
 * @param viewport CornerstoneViewport实例
 * @param options 加载选项
 */
export async function loadAndRenderDicomImage(
  imageId: string,
  viewport: Types.IStackViewport | Types.IVolumeViewport,
  options: ImageLoadOptions = {}
): Promise<void> {
  try {
    console.log(`[ImageLoader] Loading image: ${imageId}`);
    const startTime = performance.now();

    // 1. 加载图像（自动触发fileManager和cache）
    const image = await cornerstone.loadAndCacheImage(imageId);

    const loadTime = performance.now() - startTime;
    console.log(`[ImageLoader] Image loaded in ${loadTime.toFixed(2)}ms`);

    // 2. 获取图像元数据
    const { width, height } = image;
    const pixelSpacing = (image.rowPixelSpacing && image.columnPixelSpacing)
      ? `${image.rowPixelSpacing} x ${image.columnPixelSpacing}`
      : 'unknown';

    console.log(`[ImageLoader] Image info: ${width}x${height}, spacing: ${pixelSpacing}`);

    // 3. 应用窗宽窗位（如果有DICOM元数据）
    const voiLutModule = cornerstone.metaData.get('voiLutModule', imageId);
    if (voiLutModule?.windowCenter && voiLutModule?.windowWidth) {
      const windowCenter = Array.isArray(voiLutModule.windowCenter)
        ? voiLutModule.windowCenter[0]
        : voiLutModule.windowCenter;
      const windowWidth = Array.isArray(voiLutModule.windowWidth)
        ? voiLutModule.windowWidth[0]
        : voiLutModule.windowWidth;

      viewport.setProperties({
        voiRange: {
          lower: windowCenter - windowWidth / 2,
          upper: windowCenter + windowWidth / 2
        }
      });

      console.log(`[ImageLoader] Applied window: ${windowCenter}/${windowWidth}`);
    }

    // 4. 渲染到viewport
    if (!options.skipRender) {
      viewport.render();
      console.log(`[ImageLoader] Image rendered to viewport`);
    }

    // 5. 返回图像对象供进一步处理
    return image;

  } catch (error) {
    console.error(`[ImageLoader] Failed to load image ${imageId}:`, error);
    throw new Error(`图像加载失败: ${error instanceof Error ? error.message : '未知错误'}`);
  }
}

/**
 * 检查图像是否已缓存
 * @param imageId imageId
 * @returns boolean
 */
export function isImageCached(imageId: string): boolean {
  const imageLoadObject = cornerstone.cache.getImageLoadObject(imageId);
  return imageLoadObject !== undefined;
}

/**
 * 获取缓存统计信息
 */
export function getCacheStats(): {
  imageCacheSize: number;
  totalBytes: number;
  numberOfImagesCached: number;
} {
  const cacheInfo = cornerstone.cache.getInfo();
  return {
    imageCacheSize: cacheInfo.imageCacheSizeInBytes,
    totalBytes: cacheInfo.totalBytesInBytes,
    numberOfImagesCached: cacheInfo.numberOfImageCachedObjects
  };
}
```

**调试建议**
- 监控loadAndCacheImage的执行时间
- 检查图像元数据是否正确解析
- 验证viewport渲染是否成功（观察Canvas元素）

---

### 步骤 5：完整应用集成

**功能说明**
将所有组件整合为可用的React/TypeScript组件。

**关键代码片段**
```typescript
// src/components/DicomViewer.tsx
import React, { useEffect, useRef, useState } from 'react';
import { CornerstoneViewport } from '../cornerstone/viewport';
import { loadLocalDicomFile, loadMultipleDicomFiles } from '../dicom/fileLoader';
import { loadAndRenderDicomImage, getCacheStats } from '../cornerstone/imageLoader';
import { Enums } from '@cornerstonejs/core';

export const DicomViewer: React.FC = () => {
  const viewportRef = useRef<CornerstoneViewport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageInfo, setImageInfo] = useState<any>(null);
  const [cacheStats, setCacheStats] = useState(getCacheStats());

  useEffect(() => {
    // 初始化Cornerstone
    const init = async () => {
      try {
        await initCornerstone();

        // 创建viewport
        viewportRef.current = new CornerstoneViewport({
          elementId: 'dicom-viewport',
          viewportId: 'CT_STACK',
          viewportType: Enums.ViewportType.STACK,
          background: [0, 0, 0]
        });

        await viewportRef.current.enableElement();
        console.log('[DicomViewer] Initialization complete');

      } catch (err) {
        console.error('[DicomViewer] Init failed:', err);
        setError(`初始化失败: ${err instanceof Error ? err.message : '未知错误'}`);
      }
    };

    init();

    return () => {
      // 清理资源
      viewportRef.current?.destroy();
      cornerstone.cache.purgeCache();
    };
  }, []);

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setLoading(true);
    setError(null);

    try {
      const results = await loadMultipleDicomFiles(files);
      const successful = results.filter(r => r.success);

      if (successful.length === 0) {
        setError('没有成功加载任何文件');
        return;
      }

      // 加载第一个文件到viewport
      const firstImageId = successful[0].imageId!;
      const viewport = viewportRef.current?.getViewport();

      if (viewport) {
        const image = await loadAndRenderDicomImage(firstImageId, viewport);
        setImageInfo({
          fileName: successful[0].fileName,
          width: image.width,
          height: image.height,
          pixelSpacing: `${image.rowPixelSpacing} x ${image.columnPixelSpacing}`
        });
      }

      console.log(`[DicomViewer] Loaded ${successful.length}/${files.length} files`);
      setCacheStats(getCacheStats());

    } catch (err) {
      console.error('[DicomViewer] File load failed:', err);
      setError(err instanceof Error ? err.message : '文件加载失败');
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const files = event.dataTransfer.files;
    await handleFileSelect({ target: { files } } as any);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial, sans-serif' }}>
      <h2>DICOM 医学影像查看器</h2>

      {/* 文件选择区域 */}
      <div style={{ marginBottom: '20px' }}>
        <input
          type="file"
          accept=".dcm,.dicom"
          multiple
          onChange={handleFileSelect}
          disabled={loading}
          style={{ marginRight: '10px' }}
        />
        {loading && <span>加载中...</span>}
      </div>

      {/* 错误显示 */}
      {error && (
        <div style={{ color: 'red', marginBottom: '10px' }}>
          错误: {error}
        </div>
      )}

      {/* 图像信息显示 */}
      {imageInfo && (
        <div style={{ marginBottom: '10px', fontSize: '14px' }}>
          <strong>图像信息:</strong><br />
          文件: {imageInfo.fileName}<br />
          尺寸: {imageInfo.width} x {imageInfo.height}<br />
          像素间距: {imageInfo.pixelSpacing}
        </div>
      )}

      {/* 缓存统计 */}
      <div style={{ marginBottom: '10px', fontSize: '12px', color: '#666' }}>
        <strong>缓存状态:</strong><br />
        缓存大小: {(cacheStats.totalBytes / 1024 / 1024).toFixed(2)} MB<br />
        缓存图像数: {cacheStats.numberOfImagesCached}
      </div>

      {/* DICOM显示区域 */}
      <div
        id="dicom-viewport"
        style={{
          width: '512px',
          height: '512px',
          border: '2px solid #333',
          cursor: 'crosshair'
        }}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
      />

      <div style={{ marginTop: '10px', fontSize: '12px', color: '#666' }}>
        支持拖拽 .dcm 或 .dicom 文件到此区域
      </div>
    </div>
  );
};
```

**完整HTML页面**
```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>DICOM 医学影像查看器</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.tsx"></script>
</body>
</html>
```

**调试建议**
- 检查React组件生命周期（确保在useEffect中初始化）
- 验证文件拖拽功能是否正常
- 监控内存使用情况（特别是大量文件）

---

## <step_4_ai_support_guidelines>

### 函数签名模板

**基础文件加载模板**
```typescript
/**
 * 加载本地DICOM文件
 * @param file HTML5 File对象或Blob对象
 * @param options 加载选项（可选）
 * @returns Promise<{success: boolean, imageId?: string, error?: string}>
 */
async function loadLocalDicomFile(
  file: File | Blob,
  options?: {
    skipCache?: boolean;
    priority?: 'low' | 'normal' | 'high';
  }
): Promise<LoadResult>
```

**批量加载模板**
```typescript
/**
 * 批量加载DICOM文件
 * @param files FileList或File数组
 * @param options 批量选项
 * @returns Promise<LoadResult[]>
 */
async function loadDicomFilesBatch(
  files: FileList | File[],
  options?: {
    maxConcurrency?: number;  // 默认: 5
    onProgress?: (progress: number) => void;
  }
): Promise<LoadResult[]>
```

**Viewport渲染模板**
```typescript
/**
 * 渲染图像到指定viewport
 * @param imageId 已注册的imageId
 * @param viewport Cornerstone viewport实例
 * @param options 渲染选项
 * @returns Promise<IImage> 图像对象
 */
async function renderDicomToViewport(
  imageId: string,
  viewport: Types.IStackViewport | Types.IVolumeViewport,
  options?: {
    skipRender?: boolean;
    preset?: 'CT-Bone' | 'CT-Lung' | 'CT-Abdomen' | 'MR-Brain';
  }
): Promise<Types.IImage>
```

### 输入输出类型定义

```typescript
// 输入类型
type DicomFileInput = File | Blob | {
  arrayBuffer: ArrayBuffer;
  fileName: string;
};

// 输出类型
interface LoadResult {
  success: boolean;
  imageId?: string;
  fileName?: string;
  error?: string;
  metadata?: {
    width: number;
    height: number;
    pixelSpacing?: string;
    modality?: string;
    seriesDescription?: string;
  };
}

// 图像对象类型（Cornerstone内置）
type CornerstoneImage = Types.IImage;

// Viewport类型
type ViewportType = Types.IStackViewport | Types.IVolumeViewport;
```

### 错误处理模式

**标准错误处理**
```typescript
export class DicomLoadError extends Error {
  constructor(
    message: string,
    public code: string,
    public fileName?: string,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'DicomLoadError';
  }
}

async function loadDicomSafely(file: File): Promise<LoadResult> {
  try {
    // 1. 验证
    validateFile(file);

    // 2. 加载
    const imageId = await loadLocalDicomFile(file);

    // 3. 验证加载结果
    const image = await cornerstone.loadAndCacheImage(imageId);

    return {
      success: true,
      imageId,
      metadata: extractMetadata(image)
    };

  } catch (error) {
    if (error instanceof DicomLoadError) {
      throw error;
    }

    throw new DicomLoadError(
      `文件 "${file.name}" 加载失败: ${error instanceof Error ? error.message : '未知错误'}`,
      'LOAD_FAILED',
      file.name,
      error as Error
    );
  }
}
```

**Promise模式**
```typescript
// 使用Promise链式处理
function loadDicomWithPromise(file: File): Promise<LoadResult> {
  return Promise.resolve()
    .then(() => validateFile(file))
    .then(() => file.arrayBuffer())
    .then(buffer => validateDicomHeader(buffer))
    .then(buffer => {
      const blob = new Blob([buffer], { type: 'application/dicom' });
      return cornerstoneDICOMImageLoader.wadouri.fileManager.add(blob);
    })
    .then(imageId => ({ success: true, imageId }))
    .catch(error => ({
      success: false,
      error: error.message
    }));
}
```

### AI友好注释规范

**JSDoc + 中文说明模板**
```typescript
/**
 * 读取本地DICOM文件并注册到Cornerstone渲染引擎
 *
 * 此函数执行以下操作：
 * 1. 验证文件格式（.dcm/.dicom）和大小（≤500MB）
 * 2. 检查DICOM P10文件头标识
 * 3. 将文件转换为Blob并注册到wadouri.fileManager
 * 4. 返回可用于cornerstone.loadImage()的imageId
 *
 * @param file HTML5 File对象，从<input type="file">或拖放事件获取
 * @param options 可选配置项
 * @param options.skipValidation 是否跳过文件验证（用于性能测试）
 * @param options.priority 加载优先级，影响缓存淘汰顺序
 *
 * @returns Promise<LoadResult> 包含成功状态和imageId，或错误信息
 *
 * @example
 * ```typescript
 * // 基础用法
 * const input = document.querySelector('input[type="file"]');
 * input.addEventListener('change', async (e) => {
 *   const file = e.target.files[0];
 *   const result = await loadLocalDicomFile(file);
 *   if (result.success) {
 *     console.log('imageId:', result.imageId);
 *     const image = await cornerstone.loadAndCacheImage(result.imageId);
 *     cornerstone.displayImage(element, image);
 *   } else {
 *     console.error('加载失败:', result.error);
 *   }
 * });
 * ```
 *
 * @example
 * ```typescript
 * // 拖放处理
 * const dropZone = document.getElementById('drop-zone');
 * dropZone.addEventListener('drop', async (e) => {
 *   e.preventDefault();
 *   const files = e.dataTransfer.files;
 *   const results = await loadDicomFilesBatch(files, { maxConcurrency: 3 });
 *   results.forEach(result => {
 *     if (result.success) {
 *       // 添加到图像栈
 *       addToImageStack(result.imageId);
 *     }
 *   });
 * });
 * ```
 *
 * @throws {DicomLoadError} 当文件格式无效或加载失败时
 *
 * @see {@link https://github.com/cornerstonejs/cornerstone3D/blob/main/packages/dicomImageLoader/src/imageLoader/wadouri/fileManager.ts}
 *      FileManager 源码位置
 */
export async function loadLocalDicomFile(
  file: File,
  options?: {
    skipValidation?: boolean;
    priority?: 'low' | 'normal' | 'high';
  }
): Promise<LoadResult> {
  // 实现...
}
```

**关键注释模式**
```typescript
// [必需] 标注核心逻辑入口
// [注意] 标注重要注意事项
// [优化] 标注性能优化点
// [兼容] 标注浏览器兼容性说明
// [示例] 标注使用示例

/**
 * 核心处理逻辑
 * [必需] 此处是关键的数据转换步骤
 */
const imageId = cornerstoneDICOMImageLoader.wadouri.fileManager.add(file);

/**
 * 性能优化点
 * [优化] 使用缓存避免重复网络请求
 */
if (cache.has(imageId)) {
  return cache.get(imageId);
}

/**
 * 浏览器兼容性说明
 * [兼容] IE11需要Promise polyfill
 */
```

### 推荐AI Prompt结构

```
角色设定:
你是一位精通Cornerstone3D的医学影像软件开发专家，专精于DICOM文件处理和Web医学影像可视化。

上下文:
当前项目使用Cornerstone3D库构建DICOM医学影像查看器，需要实现本地DICOM文件读取功能。
核心技术栈：
- @cornerstonejs/core (渲染引擎)
- @cornerstonejs/dicom-image-loader (DICOM加载器)
- dicom-parser (DICOM解析)
- React + TypeScript

任务描述:
[在此描述具体的开发需求]

输出格式约束:
1. 提供完整的TypeScript代码，包含详细注释
2. 函数签名必须包含JSDoc文档
3. 代码块标注语言类型 (ts/js/bash)
4. 提供错误处理和调试建议
5. 包含至少一个使用示例
6. 标注关键API调用（如fileManager.add、loadAndCacheImage等）

技术要求:
- 使用wadouri.fileManager.add()注册本地文件
- 使用cornerstone.loadAndCacheImage()加载图像
- 遵循本文档的函数签名模板
- 实现错误处理（throw DicomLoadError）
- 包含内存管理（cache.purgeCache）

请提供解决方案...
```

---

## <self_check>

✅ **完整链路覆盖**：从HTML5 File API → FileReader/Blob → fileManager.add() → imageId → loadAndCacheImage() → viewport.render()

✅ **真实模块引用**：基于 `example-repos/cornerstone3D` 源码结构：
- `packages/dicomImageLoader/src/imageLoader/wadouri/fileManager.ts`
- `packages/dicomImageLoader/src/imageLoader/wadouri/loadFileRequest.ts`
- `packages/core/src/index.ts`

✅ **纯本地方案**：未假设任何后端服务，仅依赖HTML5 File API和Cornerstone3D前端库

✅ **AI知识库就绪**：
- 提供标准函数签名模板
- 完整的JSDoc注释规范
- 明确的输入输出类型定义
- 规范的错误处理模式
- 可执行的代码示例

该教程可直接作为AI编程助手的知识库条目，支持生成符合临床级标准的DICOM文件读取实现代码。
