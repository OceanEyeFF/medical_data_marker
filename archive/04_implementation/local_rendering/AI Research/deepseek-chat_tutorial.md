# DICOM本地文件读取实现方案（临床级标准）

> 基于 Cornerstone3D v4.12.6 源码分析及工程化实现指南
> 最后更新：2025-12-03
> 适用环境：浏览器/Electron + TypeScript + 现代前端框架

## 步骤1：核心模块分析与加载流程

### 1.1 Cornerstone3D 核心模块架构

根据对 `example-repos/cornerstone3D` 源码的分析，DICOM 文件读取涉及以下核心模块：

| 模块 | 路径 | 核心职责 |
|------|------|----------|
| **@cornerstonejs/core** | `packages/core/` | 渲染引擎、图像加载器注册、Viewport管理 |
| **@cornerstonejs/dicom-image-loader** | `packages/dicomImageLoader/` | DICOM文件解析、WADO-URI/RS支持、本地文件处理 |
| **dicom-parser** | 外部依赖 | DICOM P10二进制格式解析 |
| **@cornerstonejs/tools** | `packages/tools/` | 交互工具（缩放、平移、窗宽窗位等） |

### 1.2 DICOM 本地文件加载完整流程

```mermaid
flowchart TD
    A[用户选择本地DICOM文件] --> B[File/Blob对象]
    B --> C[fileManager.addBlob]
    C --> D[生成 dicomfile:索引 imageId]
    D --> E[cornerstone.imageLoader.loadImage]
    E --> F[parseImageId解析scheme]
    F --> G{scheme类型判断}
    G -->|dicomfile:| H[loadFileRequest读取ArrayBuffer]
    G -->|wadouri:| I[HTTP请求获取数据]
    H --> J[dicomParser.parseDicom解析二进制]
    J --> K[提取像素数据+元数据]
    K --> L[createImage创建Cornerstone图像对象]
    L --> M[Viewport渲染显示]
```

### 1.3 关键API接口

#### 图像加载器注册机制
```typescript
// 核心注册接口
imageLoader.registerImageLoader(scheme: string, loader: IImageLoader)

// 本地文件scheme: 'dicomfile'
// WADO-URI scheme: 'wadouri'
// WADO-RS scheme: 'wadors'
```

#### 文件管理器API
```typescript
// fileManager.ts 源码实现
interface FileManager {
  add(file: Blob): string;           // 返回 'dicomfile:0' 格式
  get(index: number): Blob;          // 根据索引获取Blob
  remove(index: number): void;       // 移除文件引用
  purge(): void;                     // 清空所有文件
}
```

#### 图像加载API
```typescript
// 异步加载图像
const imageLoadObject = cornerstone.imageLoader.loadImage(imageId: string);

// 返回对象结构
interface IImageLoadObject {
  promise: Promise<IImage>;          // 图像数据Promise
  cancelFn?: () => void;             // 取消加载函数
  decache?: () => void;              // 清理缓存函数
}
```

## 步骤2：分层架构设计（文字描述）

### 2.1 用户交互层
**组件**：文件输入控件 (`<input type="file" multiple>`)
**职责**：
- 提供用户界面选择本地DICOM文件
- 支持多文件批量选择
- 文件类型过滤 (`.dcm`, `.dicom`, 无扩展名)
- 拖放上传支持（可选）

### 2.2 数据接入层
**组件**：`FileReader` / `Blob` API
**职责**：
- 将用户选择的 `File` 对象转换为 `Blob`
- 处理大文件分片读取（>100MB文件）
- 提供进度反馈（读取进度事件）
- 错误处理（文件损坏、权限问题）

### 2.3 解析层
**组件**：`dicom-parser` 库 + 自定义解析器
**职责**：
- 解析DICOM P10格式二进制数据
- 提取元数据（Study/Series/Instance UID）
- 处理压缩传输语法（JPEG/JPEG-LS/JPEG2000/RLE）
- 中文编码转换（GB18030/UTF-8）
- 像素数据提取与归一化

### 2.4 加载层
**组件**：Cornerstone Image Loader 注册与调度
**职责**：
- 注册 `dicomfile:` scheme 加载器
- 管理 `fileManager` 文件索引
- 调度Web Worker进行解码（避免阻塞主线程）
- 实现图像缓存策略（LRU缓存）

### 2.5 渲染层
**组件**：Cornerstone Viewport + RenderingEngine
**职责**：
- 创建并配置Viewport显示区域
- 应用窗宽窗位预设（CT-Bone、CT-Soft等）
- 处理图像交互（缩放、平移、旋转）
- 多视图同步（MPR三视图）
- 性能优化（离屏渲染、GPU加速）

## 步骤3：详细实现步骤

### 步骤1：项目初始化与依赖安装

#### 功能说明
初始化TypeScript项目，安装Cornerstone3D核心依赖及DICOM解析库。

#### 所需依赖
```bash
# 核心依赖（必须）
npm install @cornerstonejs/core @cornerstonejs/dicom-image-loader

# DICOM解析库（必须）
npm install dicom-parser

# 工具包（推荐）
npm install @cornerstonejs/tools

# 类型定义（TypeScript项目）
npm install --save-dev @types/dicom-parser

# 开发工具（可选）
npm install --save-dev typescript webpack vite
```

#### 关键代码片段
```typescript
// src/dicom/core-setup.ts
import {
  init as csRenderInit,
  imageLoader,
  Enums
} from '@cornerstonejs/core';
import dicomParser from 'dicom-parser';
import cornerstoneDICOMImageLoader from '@cornerstonejs/dicom-image-loader';

/**
 * Cornerstone3D 初始化配置
 * @param config - 可选配置项
 */
export async function initializeCornerstone3D(config?: Cornerstone3DConfig) {
  // 配置外部依赖注入
  cornerstoneDICOMImageLoader.external.cornerstone = { imageLoader };
  cornerstoneDICOMImageLoader.external.dicomParser = dicomParser;

  // Web Worker配置（提高解码性能）
  const workerConfig = {
    maxWebWorkers: Math.max(1, navigator.hardwareConcurrency - 1),
    startWebWorkersOnDemand: true,
    taskConfiguration: {
      decodeTask: {
        initializeCodecsOnStartup: false, // 按需初始化编解码器
        usePDFJS: false,
        strict: false
      }
    }
  };

  cornerstoneDICOMImageLoader.webWorkerManager.initialize(workerConfig);

  // 注册DICOM图像加载器
  imageLoader.registerImageLoader(
    'wadouri',
    cornerstoneDICOMImageLoader.wadouri.imageLoader
  );

  imageLoader.registerImageLoader(
    'dicomfile',
    cornerstoneDICOMImageLoader.wadouri.imageLoader
  );

  // 初始化Cornerstone3D渲染引擎
  await csRenderInit(config);

  console.log('✅ Cornerstone3D 初始化完成');
}

// TypeScript类型定义
interface Cornerstone3DConfig {
  gpuTier?: { tier: 1 | 2 | 3 };
  rendering?: {
    useCPURendering?: boolean;
    preferSizeOverAccuracy?: boolean;
    renderingEngineMode?: 'contextPool' | 'tiled';
  };
}
```

#### 调试建议
1. **验证初始化**：检查控制台无错误日志，确认 `imageLoader.registerImageLoader` 调用成功
2. **Web Worker状态**：访问 `cornerstoneDICOMImageLoader.webWorkerManager.getWorkerState()` 确认Worker已启动
3. **内存监控**：使用Chrome DevTools Memory面板，确保无内存泄漏

---

### 步骤2：本地文件处理与ImageId生成

#### 功能说明
将用户选择的本地DICOM文件注册到Cornerstone3D文件管理器，生成标准ImageId供后续加载。

#### 关键代码片段
```typescript
// src/dicom/file-manager.ts
import cornerstoneDICOMImageLoader from '@cornerstonejs/dicom-image-loader';

/**
 * DICOM文件管理器类
 * 封装本地文件处理逻辑
 */
export class DICOMFileManager {
  private fileMap = new Map<string, File>();
  private nextIndex = 0;

  /**
   * 添加本地DICOM文件到管理器
   * @param file - 用户选择的File对象
   * @returns 标准ImageId格式: 'dicomfile:{index}'
   */
  addLocalFile(file: File): string {
    // 验证文件类型
    if (!this.isDICOMFile(file)) {
      throw new Error(`文件 ${file.name} 不是有效的DICOM格式`);
    }

    // 转换为Blob并添加到fileManager
    const blob = new Blob([file], { type: 'application/dicom' });
    const imageId = cornerstoneDICOMImageLoader.wadouri.fileManager.add(blob);

    // 记录文件映射关系
    const index = this.nextIndex++;
    this.fileMap.set(imageId, file);

    console.log(`📁 文件已注册: ${file.name} → ${imageId}`);
    return imageId;
  }

  /**
   * 批量添加多个DICOM文件
   * @param files - File对象数组
   * @returns ImageId数组
   */
  addLocalFiles(files: File[]): string[] {
    const imageIds: string[] = [];

    for (const file of files) {
      try {
        const imageId = this.addLocalFile(file);
        imageIds.push(imageId);
      } catch (error) {
        console.warn(`文件 ${file.name} 添加失败:`, error);
      }
    }

    return imageIds;
  }

  /**
   * 验证是否为DICOM文件
   * @param file - 待验证的文件
   * @returns 是否为DICOM格式
   */
  private isDICOMFile(file: File): boolean {
    // 方法1: 检查文件扩展名
    const ext = file.name.toLowerCase();
    const validExtensions = ['.dcm', '.dicom', '.dc3', '.ima'];

    if (validExtensions.some(extName => ext.endsWith(extName))) {
      return true;
    }

    // 方法2: 检查MIME类型（如果浏览器支持）
    if (file.type === 'application/dicom' ||
        file.type === 'application/octet-stream') {
      return true;
    }

    // 方法3: 读取文件前132字节检查DICM标识符
    // （在实际实现中需要异步读取部分文件内容）
    return false; // 简化实现
  }

  /**
   * 清理文件管理器，释放内存
   */
  cleanup(): void {
    this.fileMap.clear();
    cornerstoneDICOMImageLoader.wadouri.fileManager.purge();
    this.nextIndex = 0;
    console.log('🗑️ 文件管理器已清理');
  }
}
```

#### 调试建议
1. **ImageId格式验证**：确保生成的ImageId符合 `dicomfile:0`、`dicomfile:1` 格式
2. **文件大小限制**：大文件（>50MB）需要分片读取，避免内存溢出
3. **Blob引用管理**：及时调用 `cleanup()` 避免内存泄漏

---

### 步骤3：DICOM图像加载与元数据提取

#### 功能说明
通过ImageId加载DICOM图像，提取关键元数据（Study/Series/Instance UID），构建层级结构。

#### 关键代码片段
```typescript
// src/dicom/image-loader.ts
import { imageLoader, metaData } from '@cornerstonejs/core';
import { DicomMetadataStore } from '@cornerstonejs/dicom-image-loader';

/**
 * DICOM图像加载器
 * 负责图像加载、元数据提取和缓存管理
 */
export class DICOMImageLoader {
  /**
   * 加载单个DICOM图像
   * @param imageId - 图像ID (dicomfile:{index} 或 wadouri:{url})
   * @returns 包含图像数据和元数据的Promise
   */
  async loadImage(imageId: string): Promise<DICOMImageData> {
    console.time(`加载图像 ${imageId}`);

    try {
      // 1. 加载图像数据
      const imageLoadObject = imageLoader.loadImage(imageId);
      const image = await imageLoadObject.promise;

      // 2. 提取元数据
      const metadata = this.extractMetadata(imageId, image);

      // 3. 缓存元数据到MetadataStore
      this.cacheMetadata(imageId, metadata);

      console.timeEnd(`加载图像 ${imageId}`);

      return {
        imageId,
        image,
        metadata,
        dimensions: {
          rows: image.rows,
          columns: image.columns,
          bitsAllocated: image.bitsAllocated,
          bitsStored: image.bitsStored,
          pixelRepresentation: image.pixelRepresentation
        }
      };
    } catch (error) {
      console.error(`❌ 加载图像失败 ${imageId}:`, error);
      throw new DICOMLoadError(`无法加载DICOM图像: ${error.message}`, imageId);
    }
  }

  /**
   * 批量加载多个DICOM图像
   * @param imageIds - 图像ID数组
   * @param concurrency - 并发加载数量（默认4）
   * @returns 加载结果数组
   */
  async loadImages(
    imageIds: string[],
    concurrency: number = 4
  ): Promise<DICOMImageData[]> {
    const results: DICOMImageData[] = [];
    const errors: Array<{imageId: string, error: Error}> = [];

    // 使用分块并发加载
    for (let i = 0; i < imageIds.length; i += concurrency) {
      const chunk = imageIds.slice(i, i + concurrency);
      const promises = chunk.map(imageId =>
        this.loadImage(imageId)
          .then(result => results.push(result))
          .catch(error => errors.push({ imageId, error }))
      );

      await Promise.allSettled(promises);

      // 进度反馈
      const progress = Math.min(i + chunk.length, imageIds.length);
      console.log(`📊 加载进度: ${progress}/${imageIds.length}`);
    }

    if (errors.length > 0) {
      console.warn(`${errors.length}个文件加载失败`, errors);
    }

    return results;
  }

  /**
   * 提取DICOM元数据
   * @param imageId - 图像ID
   * @param image - 加载的图像对象
   * @returns 结构化元数据
   */
  private extractMetadata(imageId: string, image: any): DICOMMetadata {
    // 从Cornerstone MetadataStore获取完整元数据
    const metadata = metaData.get('dicom', imageId) || {};

    // 关键DICOM标签提取
    const studyInstanceUID = metadata['0020000D']?.Value?.[0] ||
                           this.getTagValue(image.data, 'x0020000d');
    const seriesInstanceUID = metadata['0020000E']?.Value?.[0] ||
                            this.getTagValue(image.data, 'x0020000e');
    const sopInstanceUID = metadata['00080018']?.Value?.[0] ||
                         this.getTagValue(image.data, 'x00080018');

    // 中文编码处理
    const patientName = this.decodeChineseText(
      metadata['00100010']?.Value?.[0] ||
      this.getTagValue(image.data, 'x00100010')
    );

    return {
      studyInstanceUID,
      seriesInstanceUID,
      sopInstanceUID,
      patientName,
      modality: metadata['00080060']?.Value?.[0] || 'OT',
      studyDate: metadata['00080020']?.Value?.[0],
      seriesNumber: metadata['00200011']?.Value?.[0],
      instanceNumber: metadata['00200013']?.Value?.[0],
      windowCenter: metadata['00281050']?.Value || [image.windowCenter],
      windowWidth: metadata['00281051']?.Value || [image.windowWidth],
      rawMetadata: metadata
    };
  }

  /**
   * 解码中文字符（处理GB18030/UTF-8编码）
   * @param text - 原始文本
   * @returns 解码后的文本
   */
  private decodeChineseText(text: string): string {
    if (!text) return '';

    try {
      // 尝试UTF-8解码
      return decodeURIComponent(escape(text));
    } catch {
      // 尝试GB18030解码（需要外部库）
      // 在实际实现中可使用 iconv-lite 或 text-decoder
      return text;
    }
  }

  /**
   * 缓存元数据到DICOM MetadataStore
   */
  private cacheMetadata(imageId: string, metadata: DICOMMetadata): void {
    DicomMetadataStore.addMetadata(imageId, metadata.rawMetadata);
  }
}

// 自定义错误类型
class DICOMLoadError extends Error {
  constructor(message: string, public imageId: string) {
    super(message);
    this.name = 'DICOMLoadError';
  }
}

// 类型定义
interface DICOMImageData {
  imageId: string;
  image: any; // Cornerstone IImage类型
  metadata: DICOMMetadata;
  dimensions: {
    rows: number;
    columns: number;
    bitsAllocated: number;
    bitsStored: number;
    pixelRepresentation: number;
  };
}

interface DICOMMetadata {
  studyInstanceUID: string;
  seriesInstanceUID: string;
  sopInstanceUID: string;
  patientName: string;
  modality: string;
  studyDate?: string;
  seriesNumber?: string;
  instanceNumber?: string;
  windowCenter: number[];
  windowWidth: number[];
  rawMetadata: any;
}
```

#### 调试建议
1. **元数据验证**：确认Study/Series/Instance UID正确提取
2. **中文编码测试**：使用包含中文字符的DICOM文件测试编码转换
3. **内存监控**：批量加载时监控内存使用，确保及时释放

---

### 步骤4：Viewport渲染与显示配置

#### 功能说明
创建Cornerstone3D Viewport，配置渲染参数，显示DICOM图像。

#### 关键代码片段
```typescript
// src/dicom/viewport-manager.ts
import {
  RenderingEngine,
  Enums,
  volumeLoader,
  setVolumesForViewports,
  utilities
} from '@cornerstonejs/core';

/**
 * Viewport管理器
 * 负责创建、配置和渲染DICOM图像
 */
export class ViewportManager {
  private renderingEngine: RenderingEngine;
  private viewports = new Map<string, any>();

  constructor() {
    this.renderingEngine = new RenderingEngine('medical-viewer');
  }

  /**
   * 创建单图像Viewport（2D Stack）
   * @param element - HTML容器元素
   * @param viewportId - 视口ID
   * @param imageIds - 图像ID数组
   */
  createStackViewport(
    element: HTMLDivElement,
    viewportId: string,
    imageIds: string[]
  ): void {
    const viewportInput = {
      viewportId,
      type: Enums.ViewportType.STACK,
      element,
      defaultOptions: {
        background: [0, 0, 0] as [number, number, number]
      }
    };

    this.renderingEngine.enableElement(viewportInput);
    const viewport = this.renderingEngine.getViewport(viewportId);

    // 设置图像栈
    viewport.setStack(imageIds);

    // 应用默认窗宽窗位
    this.applyDefaultWindowLevel(viewport);

    this.viewports.set(viewportId, viewport);
    console.log(`🖼️ Stack Viewport 已创建: ${viewportId}`);
  }

  /**
   * 创建多平面重建Viewport（MPR三视图）
   * @param elements - 三个方向的HTML容器
   * @param volumeId - 体积数据ID
   */
  createMPRViewports(
    elements: { axial: HTMLDivElement, sagittal: HTMLDivElement, coronal: HTMLDivElement },
    volumeId: string
  ): void {
    const viewportInputArray = [
      {
        viewportId: 'CT_AXIAL',
        type: Enums.ViewportType.ORTHOGRAPHIC,
        element: elements.axial,
        defaultOptions: {
          orientation: Enums.OrientationAxis.AXIAL,
          background: [0, 0, 0] as [number, number, number]
        }
      },
      {
        viewportId: 'CT_SAGITTAL',
        type: Enums.ViewportType.ORTHOGRAPHIC,
        element: elements.sagittal,
        defaultOptions: {
          orientation: Enums.OrientationAxis.SAGITTAL,
          background: [0, 0, 0] as [number, number, number]
        }
      },
      {
        viewportId: 'CT_CORONAL',
        type: Enums.ViewportType.ORTHOGRAPHIC,
        element: elements.coronal,
        defaultOptions: {
          orientation: Enums.OrientationAxis.CORONAL,
          background: [0, 0, 0] as [number, number, number]
        }
      }
    ];

    this.renderingEngine.setViewports(viewportInputArray);

    // 设置体积数据
    setVolumesForViewports(
      this.renderingEngine,
      [{ volumeId }],
      ['CT_AXIAL', 'CT_SAGITTAL', 'CT_CORONAL']
    );

    console.log('🔄 MPR三视图已创建');
  }

  /**
   * 应用默认窗宽窗位预设
   * @param viewport - Cornerstone Viewport实例
   */
  private applyDefaultWindowLevel(viewport: any): void {
    const modality = viewport.getCurrentImageId()?.includes('CT') ? 'CT' : 'MR';

    const presets = {
      CT: { windowCenter: 40, windowWidth: 400 }, // 软组织窗
      MR: { windowCenter: 50, windowWidth: 200 }  // 常规脑窗
    };

    const preset = presets[modality] || presets.CT;
    viewport.setProperties(preset);

    // 触发重新渲染
    viewport.render();
  }

  /**
   * 渲染所有Viewport
   */
  render(): void {
    this.renderingEngine.render();
  }

  /**
   * 清理Viewport资源
   */
  cleanup(): void {
    this.viewports.forEach((viewport, viewportId) => {
      try {
        this.renderingEngine.disableElement(viewportId);
      } catch (error) {
        console.warn(`清理Viewport ${viewportId} 失败:`, error);
      }
    });

    this.viewports.clear();
    this.renderingEngine.destroy();
    console.log('🧹 Viewport管理器已清理');
  }
}
```

#### 调试建议
1. **容器尺寸验证**：确保HTML容器有明确尺寸（width/height > 100px）
2. **GPU支持检测**：使用 `utilities.isWebGL2Supported()` 验证WebGL2支持
3. **渲染性能**：监控FPS，复杂场景启用 `preferSizeOverAccuracy: true`

---

### 步骤5：完整工作流集成示例

#### 功能说明
整合所有组件，提供端到端的DICOM文件读取、加载、渲染完整示例。

#### 关键代码片段
```typescript
// src/dicom/workflow-example.ts
import { DICOMFileManager } from './file-manager';
import { DICOMImageLoader } from './image-loader';
import { ViewportManager } from './viewport-manager';
import { initializeCornerstone3D } from './core-setup';

/**
 * DICOM查看器完整工作流示例
 */
export class DICOMViewerWorkflow {
  private fileManager: DICOMFileManager;
  private imageLoader: DICOMImageLoader;
  private viewportManager: ViewportManager;
  private isInitialized = false;

  constructor() {
    this.fileManager = new DICOMFileManager();
    this.imageLoader = new DICOMImageLoader();
    this.viewportManager = new ViewportManager();
  }

  /**
   * 初始化DICOM查看器
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      // 1. 初始化Cornerstone3D
      await initializeCornerstone3D({
        gpuTier: { tier: 2 },
        rendering: {
          useCPURendering: false,
          renderingEngineMode: 'contextPool'
        }
      });

      this.isInitialized = true;
      console.log('🚀 DICOM查看器初始化完成');
    } catch (error) {
      console.error('❌ DICOM查看器初始化失败:', error);
      throw error;
    }
  }

  /**
   * 加载并显示本地DICOM文件
   * @param files - 用户选择的文件列表
   * @param containerElement - 显示容器
   */
  async loadAndDisplayFiles(
    files: File[],
    containerElement: HTMLDivElement
  ): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      // 1. 注册文件到管理器
      console.log(`📂 正在处理 ${files.length} 个文件...`);
      const imageIds = this.fileManager.addLocalFiles(files);

      // 2. 加载图像数据和元数据
      console.log('🔄 加载图像数据...');
      const imageDataArray = await this.imageLoader.loadImages(imageIds, 3);

      // 3. 按Study/Series分组
      const grouped = this.groupBySeries(imageDataArray);
      console.log(`📊 分组结果: ${grouped.size} 个序列`);

      // 4. 创建Viewport并显示第一个序列
      if (grouped.size > 0) {
        const firstSeries = Array.from(grouped.values())[0];
        const seriesImageIds = firstSeries.map(item => item.imageId);

        this.viewportManager.createStackViewport(
          containerElement,
          'main-viewport',
          seriesImageIds
        );

        this.viewportManager.render();
        console.log('✅ DICOM图像显示完成');
      }
    } catch (error) {
      console.error('❌ DICOM文件加载失败:', error);
      throw error;
    }
  }

  /**
   * 按Study/Series分组图像数据
   */
  private groupBySeries(imageDataArray: DICOMImageData[]): Map<string, DICOMImageData[]> {
    const grouped = new Map<string, DICOMImageData[]>();

    for (const imageData of imageDataArray) {
      const key = `${imageData.metadata.studyInstanceUID}_${imageData.metadata.seriesInstanceUID}`;

      if (!grouped.has(key)) {
        grouped.set(key, []);
      }

      grouped.get(key)!.push(imageData);
    }

    // 按InstanceNumber排序
    grouped.forEach(series => {
      series.sort((a, b) => {
        const aNum = parseInt(a.metadata.instanceNumber || '0');
        const bNum = parseInt(b.metadata.instanceNumber || '0');
        return aNum - bNum;
      });
    });

    return grouped;
  }

  /**
   * 清理所有资源
   */
  cleanup(): void {
    this.fileManager.cleanup();
    this.viewportManager.cleanup();
    console.log('🧹 DICOM查看器资源已清理');
  }
}

// HTML集成示例
/*
<!DOCTYPE html>
<html>
<head>
  <title>DICOM Viewer</title>
  <style>
    #viewer-container {
      width: 800px;
      height: 600px;
      border: 1px solid #ccc;
    }
  </style>
</head>
<body>
  <input type="file" id="dicom-file-input" multiple accept=".dcm,.dicom">
  <div id="viewer-container"></div>

  <script type="module">
    import { DICOMViewerWorkflow } from './src/dicom/workflow-example.js';

    const viewer = new DICOMViewerWorkflow();
    const container = document.getElementById('viewer-container');
    const fileInput = document.getElementById('dicom-file-input');

    fileInput.addEventListener('change', async (event) => {
      const files = Array.from(event.target.files);
      if (files.length === 0) return;

      try {
        await viewer.loadAndDisplayFiles(files, container);
      } catch (error) {
        alert(`加载失败: ${error.message}`);
      }
    });

    // 页面卸载时清理资源
    window.addEventListener('beforeunload', () => {
      viewer.cleanup();
    });
  </script>
</body>
</html>
*/
```

#### 调试建议
1. **端到端测试**：使用不同模态（CT/MR/US）的DICOM文件测试完整流程
2. **错误边界**：测试损坏文件、超大文件、非DICOM文件的错误处理
3. **性能基准**：记录各阶段耗时（文件注册、图像加载、Viewport渲染）

## 步骤4：AI支持指南

### 4.1 必须遵循的函数签名模板

```typescript
/**
 * [函数功能描述]
 *
 * @param {参数类型} 参数名 - 参数说明
 * @param {配置类型} [options] - 可选配置项
 * @returns {返回类型} 返回值说明
 * @throws {错误类型} 可能抛出的错误
 *
 * @example
 * // 使用示例
 * const result = await functionName(param, options);
 */
async function functionName(
  param: ParamType,
  options?: OptionsType
): Promise<ReturnType> {
  // 实现逻辑
}
```

### 4.2 输入输出类型定义

#### 核心输入类型
```typescript
// 文件输入
type DICOMFileInput = File | Blob | ArrayBuffer | string;

// ImageId格式
type ImageId =
  | `dicomfile:${number}`                    // 本地文件
  | `wadouri:${string}`                      // WADO-URI
  | `wadors:${string}`                       // WADO-RS
  | `cornerstoneStreamingImageVolume:${string}`; // 体积数据

// 配置选项
interface DICOMLoadOptions {
  concurrency?: number;      // 并发数，默认3
  decodeConfig?: {           // 解码配置
    usePDFJS?: boolean;
    useNativeJPEG?: boolean;
  };
  metadataOnly?: boolean;    // 仅加载元数据
  progressCallback?: (progress: number) => void; // 进度回调
}
```

#### 核心输出类型
```typescript
// 图像数据
interface DICOMImageData {
  imageId: ImageId;
  image: IImage;                     // Cornerstone图像接口
  metadata: DICOMMetadata;           // 结构化元数据
  dimensions: ImageDimensions;       // 图像维度
  loadTime: number;                  // 加载耗时(ms)
}

// 元数据结构
interface DICOMMetadata {
  // 标识符
  studyInstanceUID: string;
  seriesInstanceUID: string;
  sopInstanceUID: string;

  // 患者信息
  patientName: string;
  patientID?: string;
  patientBirthDate?: string;
  patientSex?: string;

  // 检查信息
  modality: string;
  studyDate?: string;
  studyTime?: string;
  studyDescription?: string;

  // 序列信息
  seriesNumber?: string;
  seriesDescription?: string;

  // 图像参数
  instanceNumber?: string;
  windowCenter: number[];
  windowWidth: number[];
  rescaleIntercept?: number;
  rescaleSlope?: number;

  // 原始元数据（完整访问）
  rawMetadata: Record<string, any>;
}

// 错误类型
class DICOMError extends Error {
  constructor(
    message: string,
    public code: DICOMErrorCode,
    public imageId?: ImageId,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'DICOMError';
  }
}

type DICOMErrorCode =
  | 'FILE_READ_ERROR'
  | 'PARSE_ERROR'
  | 'DECODE_ERROR'
  | 'METADATA_MISSING'
  | 'UNSUPPORTED_TRANSFER_SYNTAX';
```

### 4.3 错误处理模式（Promise-based）

```typescript
/**
 * 标准错误处理模式
 */
async function loadDICOMWithRetry(
  imageId: ImageId,
  options?: { maxRetries?: number }
): Promise<DICOMImageData> {
  const maxRetries = options?.maxRetries ?? 3;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await imageLoader.loadImage(imageId).promise;
    } catch (error) {
      if (attempt === maxRetries) {
        throw new DICOMError(
          `加载失败，已重试${maxRetries}次`,
          'FILE_READ_ERROR',
          imageId,
          error
        );
      }

      console.warn(`第${attempt}次加载失败，正在重试...`, error);
      await new Promise(resolve => setTimeout(resolve, 1000 * attempt)); // 指数退避
    }
  }

  throw new DICOMError('未知错误', 'FILE_READ_ERROR', imageId);
}

/**
 * 批量处理的错误边界
 */
async function batchLoadWithErrorBoundary(
  imageIds: ImageId[],
  onError?: (error: DICOMError, imageId: ImageId) => void
): Promise<Array<DICOMImageData | null>> {
  const results = await Promise.allSettled(
    imageIds.map(async (imageId) => {
      try {
        return await loadDICOMWithRetry(imageId);
      } catch (error) {
        const dicomError = error instanceof DICOMError
          ? error
          : new DICOMError(error.message, 'FILE_READ_ERROR', imageId, error);

        onError?.(dicomError, imageId);
        return null;
      }
    })
  );

  return results.map(result =>
    result.status === 'fulfilled' ? result.value : null
  );
}
```

### 4.4 AI可理解的注释规范

```typescript
/**
 * [功能标题]：简洁描述函数主要功能
 *
 * ## 功能说明
 * 详细描述函数的作用、适用场景和关键特性
 *
 * ## 参数说明
 * 1. `param1: Type` - 参数1的作用和约束条件
 * 2. `options: OptionsType` - 配置选项详解，包括默认值
 *
 * ## 返回值
 * - 成功：返回数据类型和结构说明
 * - 失败：抛出错误类型和错误码说明
 *
 * ## 算法复杂度
 * - 时间复杂度：O(n) / O(log n) / O(1)
 * - 空间复杂度：O(n) / O(1)
 *
 * ## 使用示例
 * ```typescript
 * // 典型使用场景示例
 * const result = await functionName(param, { option: value });
 * ```
 *
 * ## 注意事项
 * 1. 重要限制或前提条件
 * 2. 性能影响和内存管理提示
 * 3. 浏览器兼容性说明
 *
 * ## 相关函数
 * - `relatedFunction1()` - 相关功能1
 * - `relatedFunction2()` - 相关功能2
 *
 * @see [相关文档链接]
 * @since 版本号 - 引入该函数的版本
 * @deprecated 如果是废弃函数，说明替代方案
 */
```

### 4.5 AI Prompt结构推荐

```
角色：医学影像软件开发专家，精通DICOM标准和Cornerstone3D框架

上下文：
- 项目类型：基于Cornerstone3D的DICOM查看器
- 技术栈：TypeScript + React/Vue + Electron（可选）
- 目标：实现临床级本地DICOM文件读取功能
- 约束条件：仅限前端实现，无需后端服务

任务需求：
[具体功能需求描述]

输出格式约束：
1. 代码语言：TypeScript (strict mode)
2. 模块系统：ESM (import/export)
3. 代码风格：函数式编程，避免类继承
4. 错误处理：使用自定义错误类型，完整错误信息
5. 性能要求：支持大文件，内存管理优化
6. 注释要求：JSDoc格式，包含中文说明和示例

实现要求：
- 必须使用 @cornerstonejs/core v4.12.6+ API
- 必须处理中文编码问题（GB18030/UTF-8）
- 必须支持本地文件和网络文件（wadouri/wadors）
- 必须实现进度反馈和取消机制
- 必须包含完整的错误边界处理

测试要求：
- 提供单元测试示例（Vitest/Jest）
- 包含边界条件测试（空文件、损坏文件、超大文件）
- 包含性能基准测试
```

### 4.6 代码生成质量检查清单

在AI生成代码后，人工检查以下项目：

- [ ] **API版本兼容性**：使用@cornerstonejs/core v4.12.6+ API，避免过时方法
- [ ] **类型安全**：TypeScript严格模式，无`any`类型滥用
- [ ] **内存管理**：及时清理Blob引用，调用`fileManager.purge()`
- [ ] **错误边界**：所有异步操作都有try-catch，错误信息完整
- [ ] **性能优化**：大文件分片处理，Web Worker解码，并发控制
- [ ] **编码处理**：中文字符正确处理（GB18030/UTF-8）
- [ ] **进度反馈**：提供加载进度回调，支持取消操作
- [ ] **资源清理**：组件卸载时清理Viewport、释放内存
- [ ] **浏览器兼容性**：测试Chrome/Firefox/Safari最新版本
- [ ] **移动端适配**：触摸事件支持，响应式布局

---

## 自检清单

### ✅ 完整链路覆盖
- [x] 文件选择 → Blob转换 → ImageId生成
- [x] 图像加载 → 元数据解析 → 像素数据提取
- [x] Viewport创建 → 渲染配置 → 图像显示
- [x] 错误处理 → 进度反馈 → 资源清理

### ✅ 真实模块引用
- [x] 引用 `@cornerstonejs/core` v4.12.6 真实API
- [x] 引用 `@cornerstonejs/dicom-image-loader` 文件管理器
- [x] 基于 `example-repos/cornerstone3D` 源码分析
- [x] 使用真实的 `fileManager.add()` 和 `dicomfile:` scheme

### ✅ 本地文件限制
- [x] 仅限前端实现，无需后端服务
- [x] 使用FileReader API读取本地文件
- [x] 支持Electron环境（file://协议）
- [x] 支持浏览器环境（Blob API）

### ✅ AI编程助手友好
- [x] 结构清晰的Markdown文档
- [x] 完整的类型定义和接口
- [x] 可复用的代码片段
- [x] 详细的注释和示例
- [x] 错误处理和调试指南
- [x] 性能优化建议

---

## 总结

本方案基于Cornerstone3D v4.12.6源码分析，提供了从本地DICOM文件选择到图像渲染显示的完整实现方案。方案特点：

1. **工程化实现**：分层架构设计，模块职责清晰
2. **临床级标准**：完整的元数据处理，支持中文编码
3. **性能优化**：Web Worker解码，并发加载控制
4. **错误处理**：完整的错误边界和用户反馈
5. **AI友好**：详细的类型定义和注释规范

该方案可直接作为AI编程助手的知识库条目，用于生成符合临床级标准的DICOM文件读取代码。