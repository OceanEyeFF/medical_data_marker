# 本地DICOM文件渲染实现方案

## 文档信息

**文档版本**: v1.0
**创建日期**: 2025-12-01
**作者**: 开发团队
**审核状态**: 待审核
**文档类型**: 技术实施方案

## 执行摘要

本方案提供完整的本地DICOM文件渲染实现方案，通过Electron IPC机制和Cornerstone3D的`dicomfile`协议，实现安全的本地文件访问和渲染。方案基于最小架构改动原则，利用现有技术栈完成本地文件支持，避免引入额外的HTTP服务器或其他复杂组件。

## 1. 技术架构设计

### 1.1 整体架构

```mermaid
graph LR
    A[用户选择DICOM文件] --> B[主进程读取文件]
    B --> C[IPC传输文件数据]
    C --> D[渲染进程接收数据]
    D --> E[创建Blob对象]
    E --> F[注册到fileManager]
    F --> G[生成dicomfile: URL]
    G --> H[Cornerstone3D渲染]
```

### 1.2 数据流设计

**数据流转过程**:

1. **文件选择阶段**
   ```
   用户在渲染进程UI中选择本地DICOM文件
   ↓
   触发文件读取请求
   ```

2. **主进程读取阶段**
   ```
   渲染进程 → IPC → 主进程
   ↓
   使用fs模块读取文件为ArrayBuffer
   ↓
   返回文件数据和元信息
   ```

3. **数据传输阶段**
   ```
   主进程 → IPC → 渲染进程
   ↓
   文件数据以ArrayBuffer形式传输
   ↓
   传输文件路径、名称、大小等信息
   ```

4. **渲染进程处理阶段**
   ```
   接收ArrayBuffer数据
   ↓
   转换为Blob对象
   ↓
   注册到wadouri的fileManager
   ↓
   生成dicomfile:协议的imageId
   ```

5. **图像渲染阶段**
   ```
   Cornerstone3D处理dicomfile: URL
   ↓
   从fileManager获取Blob数据
   ↓
   使用dicom-parser解析DICOM
   ↓
   渲染图像到Canvas
   ```

### 1.3 技术优势

- ✅ **原生支持**: 利用Cornerstone3D的`dicomfile`协议
- ✅ **零服务器**: 无需HTTP服务器或额外依赖
- ✅ **安全隔离**: 遵循Electron安全最佳实践
- ✅ **高效传输**: 直接内存传输，避免磁盘I/O
- ✅ **类型安全**: 完整的TypeScript类型支持

## 2. 实现细节设计

### 2.1 IPC协议设计

**新增IPC接口**:

```typescript
// src/types/electron.d.ts
interface ElectronAPI {
  // 新增本地DICOM文件读取接口
  readLocalDicomFile: (filePath: string) => Promise<{
    success: boolean;
    data?: ArrayBuffer;
    fileName?: string;
    fileSize?: number;
    error?: string;
  }>;

  // 可选：批量读取DICOM文件
  readLocalDicomFiles: (filePaths: string[]) => Promise<{
    success: boolean;
    files: Array<{
      filePath: string;
      fileName: string;
      data: ArrayBuffer;
      fileSize: number;
    }>;
    error?: string;
  }>;
}
```

### 2.2 主进程实现

**新增文件**: `src/main/services/dicomFileService.ts`

```typescript
import fs from 'fs/promises';
import path from 'path';

export class DicomFileService {
  /**
   * 读取本地DICOM文件
   * @param filePath DICOM文件完整路径
   * @returns 文件数据和元信息
   */
  async readDicomFile(filePath: string): Promise<{
    success: boolean;
    data?: ArrayBuffer;
    fileName?: string;
    fileSize?: number;
    error?: string;
  }> {
    try {
      // 验证文件路径
      if (!filePath || typeof filePath !== 'string') {
        throw new Error('无效的文件路径');
      }

      // 检查文件是否存在
      await fs.access(filePath);

      // 读取文件
      const fileBuffer = await fs.readFile(filePath);
      const arrayBuffer = fileBuffer.buffer.slice(
        fileBuffer.byteOffset,
        fileBuffer.byteOffset + fileBuffer.byteLength
      );

      // 验证DICOM文件头 (检查DICM标识)
      const header = new Uint8Array(arrayBuffer, 128, 4);
      const dicmCheck = String.fromCharCode(...header);
      if (dicmCheck !== 'DICM') {
        throw new Error('不是有效的DICOM P10格式文件');
      }

      return {
        success: true,
        data: arrayBuffer,
        fileName: path.basename(filePath),
        fileSize: fileBuffer.byteLength,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '读取文件失败',
      };
    }
  }

  /**
   * 批量读取DICOM文件
   * @param filePaths 文件路径数组
   * @returns 批量读取结果
   */
  async readDicomFiles(filePaths: string[]): Promise<{
    success: boolean;
    files: Array<{
      filePath: string;
      fileName: string;
      data: ArrayBuffer;
      fileSize: number;
    }>;
    error?: string;
  }> {
    try {
      const results = await Promise.all(
        filePaths.map(async (filePath) => {
          const result = await this.readDicomFile(filePath);
          if (!result.success || !result.data) {
            return null;
          }

          return {
            filePath,
            fileName: result.fileName || path.basename(filePath),
            data: result.data,
            fileSize: result.fileSize || 0,
          };
        })
      );

      // 过滤成功的文件
      const files = results.filter((f): f is NonNullable<typeof f> => f !== null);

      return {
        success: true,
        files,
      };
    } catch (error) {
      return {
        success: false,
        files: [],
        error: error instanceof Error ? error.message : '批量读取失败',
      };
    }
  }
}

// 导出单例实例
export const dicomFileService = new DicomFileService();
```

**主进程IPC注册**: `src/main/ipc/dicomHandler.ts`

```typescript
import { ipcMain } from 'electron';
import { dicomFileService } from '../services/dicomFileService';

export function registerDicomHandlers() {
  // 处理本地DICOM文件读取请求
  ipcMain.handle('dicom:read-local-file', async (event, filePath: string) => {
    return await dicomFileService.readDicomFile(filePath);
  });

  // 处理批量本地DICOM文件读取请求
  ipcMain.handle('dicom:read-local-files', async (event, filePaths: string[]) => {
    return await dicomFileService.readDicomFiles(filePaths);
  });
}
```

### 2.3 预加载脚本更新

**修改文件**: `src/preload/index.ts`

```typescript
import { contextBridge, ipcRenderer } from 'electron';

// ... 现有API ...

// 新增本地DICOM文件处理API
contextBridge.exposeInMainWorld('electronAPI', {
  ...existingAPI,

  // 本地DICOM文件读取
  readLocalDicomFile: (filePath: string) =>
    ipcRenderer.invoke('dicom:read-local-file', filePath),

  readLocalDicomFiles: (filePaths: string[]) =>
    ipcRenderer.invoke('dicom:read-local-files', filePaths),
});
```

### 2.4 渲染进程实现

**新增文件**: `src/renderer/utils/dicomFileManager.ts`

```typescript
importwadouri from '@cornerstonejs/dicom-image-loader/dist/esm/imageLoader/wadouri';

/**
 * DICOM文件管理器
 * 负责管理本地文件的Blob注册和访问
 */
export class DicomFileManager {
  private static instance: DicomFileManager;
  private fileCache = new Map<string, {
    blob: Blob;
    index: number;
    fileName: string;
  }>();

  private constructor() {}

  public static getInstance(): DicomFileManager {
    if (!DicomFileManager.instance) {
      DicomFileManager.instance = new DicomFileManager();
    }
    return DicomFileManager.instance;
  }

  /**
   * 注册本地DICOM文件到wadouri的fileManager
   * @param filePath 文件路径
   * @param fileData 文件数据 (ArrayBuffer)
   * @returns 注册的imageId
   */
  public registerFile(filePath: string, fileData: ArrayBuffer): string {
    try {
      // 创建Blob对象
      const blob = new Blob([fileData], { type: 'application/dicom' });

      // 注册到wadouri的fileManager
      const fileIndex = wadouri.fileManager.add(blob);

      // 缓存文件信息
      this.fileCache.set(filePath, {
        blob,
        index: fileIndex,
        fileName: filePath.split(/[\\/]/).pop() || 'unknown.dcm',
      });

      // 生成dicomfile:协议的imageId
      const imageId = `dicomfile:${fileIndex}`;

      return imageId;
    } catch (error) {
      console.error('[DicomFileManager] 注册文件失败:', error);
      throw new Error(`注册文件失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 清理所有缓存文件
   */
  public clearCache(): void {
    try {
      // 清理wadouri的fileManager
      wadouri.fileManager.purge();

      // 清理本地缓存
      this.fileCache.clear();

      console.log('[DicomFileManager] 文件缓存已清理');
    } catch (error) {
      console.error('[DicomFileManager] 清理缓存失败:', error);
    }
  }

  /**
   * 获取已注册文件的信息
   * @param filePath 文件路径
   * @returns 文件信息
   */
  public getFileInfo(filePath: string) {
    return this.fileCache.get(filePath);
  }

  /**
   * 获取所有已注册的文件路径
   * @returns 文件路径列表
   */
  public getRegisteredFiles(): string[] {
    return Array.from(this.fileCache.keys());
  }
}

// 导出单例实例
export const dicomFileManager = DicomFileManager.getInstance();
```

### 2.5 文件选择组件更新

**修改文件**: `src/renderer/components/FileBrowser.tsx`

```typescript
import React, { useState } from 'react';
import { dicomFileManager } from '../utils/dicomFileManager';

interface FileItem {
  id: string;
  name: string;
  path: string;
  size: number;
  type: string;
}

interface FileBrowserProps {
  onFileSelect: (file: FileItem) => void;
}

export const FileBrowser: React.FC<FileBrowserProps> = ({ onFileSelect }) => {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(false);

  /**
   * 选择DICOM文件
   */
  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = event.target.files;
    if (!selectedFiles || selectedFiles.length === 0) return;

    setLoading(true);

    try {
      // 获取选中的文件
      const file = selectedFiles[0];
      const fileItem: FileItem = {
        id: crypto.randomUUID(),
        name: file.name,
        path: file.path, // Electron的本地文件路径
        size: file.size,
        type: file.type,
      };

      setFiles([fileItem]);

      // 通知父组件文件已选择
      onFileSelect(fileItem);

      console.log('[FileBrowser] 文件已选择:', fileItem);
    } catch (error) {
      console.error('[FileBrowser] 文件选择失败:', error);
      alert(`文件选择失败: ${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="file-browser">
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          选择DICOM文件
        </label>
        <input
          type="file"
          accept=".dcm,.dicom,application/dicom"
          onChange={handleFileSelect}
          disabled={loading}
          className="block w-full text-sm text-gray-500
                     file:mr-4 file:py-2 file:px-4
                     file:rounded-full file:border-0
                     file:text-sm file:font-semibold
                     file:bg-blue-50 file:text-blue-700
                     hover:file:bg-blue-100
                     disabled:opacity-50"
        />
        {loading && (
          <p className="mt-2 text-sm text-gray-500">正在准备文件...</p>
        )}
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-gray-700">已选择文件:</h4>
          {files.map((file) => (
            <div
              key={file.id}
              className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {file.name}
                </p>
                <p className="text-sm text-gray-500">
                  {(file.size / 1024).toFixed(1)} KB
                </p>
              </div>
              <div className="ml-4">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                  就绪
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
```

### 2.6 MainLayout组件更新

**修改文件**: `src/renderer/components/MainLayout.tsx`

```typescript
import React, { useState } from 'react';
import { FileBrowser } from './FileBrowser';
import { DicomViewer } from './DicomViewer';
import { dicomFileManager } from '../utils/dicomFileManager';

interface SelectedFile {
  id: string;
  name: string;
  path: string;
  size: number;
  type: string;
}

export const MainLayout: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<SelectedFile | null>(null);
  const [loading, setLoading] = useState(false);

  /**
   * 处理文件选择
   */
  const handleFileSelect = async (file: SelectedFile) => {
    setLoading(true);

    try {
      console.log('[MainLayout] 开始读取文件:', file.path);

      // 通过IPC读取本地DICOM文件
      const result = await window.electronAPI.readLocalDicomFile(file.path);

      if (!result.success) {
        throw new Error(result.error || '读取文件失败');
      }

      if (!result.data) {
        throw new Error('文件数据为空');
      }

      console.log('[MainLayout] 文件读取成功:', {
        fileName: result.fileName,
        fileSize: result.fileSize,
      });

      // 注册文件到DicomFileManager
      const imageId = dicomFileManager.registerFile(file.path, result.data);

      console.log('[MainLayout] 文件已注册到wadouri:', imageId);

      // 保存选中的文件信息
      setSelectedFile({
        ...file,
        imageId, // 添加imageId
      });

    } catch (error) {
      console.error('[MainLayout] 文件处理失败:', error);
      alert(`处理DICOM文件失败: ${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setLoading(false);
    }
  };

  /**
   * 处理文件取消选择
   */
  const handleFileClear = () => {
    setSelectedFile(null);

    // 清理文件缓存
    dicomFileManager.clearCache();

    console.log('[MainLayout] 文件已清理');
  };

  return (
    <div className="min-h-screen bg-gray-100">
      {/* 顶部导航栏 */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <h1 className="text-2xl font-bold text-gray-900">
              医疗数据标记工具
            </h1>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-500">
                v1.0.0
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* 主要内容区域 */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* 左侧文件选择面板 */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">
                文件选择
              </h2>
              <FileBrowser onFileSelect={handleFileSelect} />

              {selectedFile && (
                <div className="mt-6 pt-6 border-t border-gray-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-medium text-gray-900">
                        当前文件
                      </h3>
                      <p className="text-sm text-gray-500">
                        {selectedFile.name}
                      </p>
                    </div>
                    <button
                      onClick={handleFileClear}
                      className="ml-4 px-3 py-1 text-sm text-red-600 hover:text-red-800"
                    >
                      清除
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 右侧DICOM查看器 */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">
                  DICOM查看器
                </h2>
                {loading && (
                  <div className="flex items-center text-sm text-blue-600">
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    处理中...
                  </div>
                )}
              </div>

              {/* DICOM查看器区域 */}
              <div className="border border-gray-200 rounded-lg">
                {selectedFile ? (
                  <DicomViewer
                    imageId={(selectedFile as any).imageId}
                    fileName={selectedFile.name}
                  />
                ) : (
                  <div className="flex items-center justify-center h-96 text-gray-500">
                    请选择一个DICOM文件进行查看
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
```

### 2.7 DicomViewer组件更新

**修改文件**: `src/renderer/components/DicomViewer.tsx`

```typescript
import React, { useEffect, useRef, useState } from 'react';
import { initializeCornerstone } from '../utils/cornerstoneInit';

interface DicomViewerProps {
  imageId: string;
  fileName: string;
}

export const DicomViewer: React.FC<DicomViewerProps> = ({ imageId, fileName }) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imageInfo, setImageInfo] = useState<any>(null);

  useEffect(() => {
    const initializeViewer = async () => {
      try {
        setLoading(true);
        setError(null);

        console.log('[DicomViewer] 开始初始化:', imageId);

        // 初始化Cornerstone3D
        await initializeCornerstone();

        console.log('[DicomViewer] Cornerstone3D初始化完成');

        // TODO: 实现具体的图像渲染逻辑
        // 这里需要使用Cornerstone3D的渲染API
        // 例如： cornerstone.loadAndCacheImage(imageId)
        // 然后使用 cornerstone.displayImage()

        console.log('[DicomViewer] 图像加载和渲染逻辑待实现');

        setLoading(false);
      } catch (err) {
        console.error('[DicomViewer] 初始化失败:', err);
        setError(err instanceof Error ? err.message : '初始化失败');
        setLoading(false);
      }
    };

    if (imageId && viewportRef.current) {
      initializeViewer();
    }
  }, [imageId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">正在加载DICOM图像...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="text-red-600 text-xl mb-2">⚠️</div>
          <p className="text-red-600 font-medium mb-2">加载失败</p>
          <p className="text-sm text-gray-500">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            重新加载
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* 图像信息面板 */}
      {imageInfo && (
        <div className="absolute top-4 left-4 bg-black bg-opacity-50 text-white p-3 rounded-lg text-sm z-10">
          <div>文件: {fileName}</div>
          <div>尺寸: {imageInfo.width} × {imageInfo.height}</div>
          <div>位深度: {imageInfo.bitsStored}</div>
        </div>
      )}

      {/* Cornerstone3D渲染区域 */}
      <div
        ref={viewportRef}
        className="w-full h-96 bg-black rounded-lg"
        style={{ minHeight: '400px' }}
      />

      {/* 工具栏 */}
      <div className="absolute bottom-4 left-4 right-4 bg-white bg-opacity-90 p-2 rounded-lg shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex space-x-2">
            <button className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200">
              缩放
            </button>
            <button className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200">
              平移
            </button>
            <button className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200">
              窗口调整
            </button>
          </div>
          <div className="text-sm text-gray-600">
            imageId: {imageId}
          </div>
        </div>
      </div>
    </div>
  );
};
```

## 3. 实施步骤

### 3.1 实施清单

**阶段1: 核心服务实现** (预计: 4小时)

| 任务 | 文件 | 预计时间 | 完成标准 |
|------|------|----------|----------|
| 创建DicomFileService | `src/main/services/dicomFileService.ts` | 1小时 | 文件读取和验证功能 |
| 注册IPC处理器 | `src/main/ipc/dicomHandler.ts` | 30分钟 | IPC通信正常 |
| 更新预加载脚本 | `src/preload/index.ts` | 30分钟 | API暴露完成 |
| 创建DicomFileManager | `src/renderer/utils/dicomFileManager.ts` | 1小时 | 文件注册功能 |
| 更新类型定义 | `src/types/electron.d.ts` | 30分钟 | 类型安全保证 |

**阶段2: UI组件更新** (预计: 3小时)

| 任务 | 文件 | 预计时间 | 完成标准 |
|------|------|----------|----------|
| 更新FileBrowser组件 | `src/renderer/components/FileBrowser.tsx` | 1小时 | 文件选择功能 |
| 更新MainLayout组件 | `src/renderer/components/MainLayout.tsx` | 1.5小时 | 文件处理流程 |
| 更新DicomViewer组件 | `src/renderer/components/DicomViewer.tsx` | 1小时 | 图像显示集成 |
| 添加加载状态 | 多个组件 | 30分钟 | 用户体验优化 |

**阶段3: 测试和优化** (预计: 2小时)

| 任务 | 文件 | 预计时间 | 完成标准 |
|------|------|----------|----------|
| 功能测试 | 整个应用 | 1小时 | 基本功能正常 |
| 错误处理测试 | 整个应用 | 30分钟 | 异常情况处理 |
| 性能优化 | 关键组件 | 30分钟 | 内存和性能 |

### 3.2 代码变更统计

**新增文件**: 2个
- `src/main/services/dicomFileService.ts`
- `src/renderer/utils/dicomFileManager.ts`

**修改文件**: 4个
- `src/main/ipc/dicomHandler.ts` (新增)
- `src/preload/index.ts`
- `src/renderer/components/FileBrowser.tsx`
- `src/renderer/components/MainLayout.tsx`
- `src/renderer/components/DicomViewer.tsx`
- `src/types/electron.d.ts`

**总代码行数**: 约600行
**实施总时间**: 9小时 (1工作日)

### 3.3 关键代码片段

**IPC调用示例**:
```typescript
// 渲染进程调用
const result = await window.electronAPI.readLocalDicomFile(filePath);
if (result.success && result.data) {
  const imageId = dicomFileManager.registerFile(filePath, result.data);
  // 使用imageId进行渲染
}
```

**文件注册示例**:
```typescript
// 注册文件到wadouri
const fileIndex = wadouri.fileManager.add(blob);
const imageId = `dicomfile:${fileIndex}`;

// Cornerstone3D渲染
const image = await cornerstone.loadAndCacheImage(imageId);
cornerstone.displayImage(viewportElement, image);
```

## 4. 错误处理和调试

### 4.1 常见错误处理

**文件读取错误**:
```typescript
try {
  const result = await window.electronAPI.readLocalDicomFile(filePath);
  if (!result.success) {
    throw new Error(result.error);
  }
} catch (error) {
  console.error('文件读取失败:', error);
  // 显示用户友好的错误信息
  alert(`无法读取DICOM文件: ${error.message}`);
}
```

**DICOM格式错误**:
```typescript
// 在DicomFileService中验证
const header = new Uint8Array(arrayBuffer, 128, 4);
const dicmCheck = String.fromCharCode(...header);
if (dicmCheck !== 'DICM') {
  throw new Error('不是有效的DICOM P10格式文件');
}
```

**渲染错误**:
```typescript
try {
  await cornerstone.loadAndCacheImage(imageId);
} catch (error) {
  console.error('图像加载失败:', error);
  setError('无法加载DICOM图像，请检查文件格式');
}
```

### 4.2 调试日志

**主进程日志**:
```typescript
console.log('[DicomFileService] 开始读取文件:', filePath);
console.log('[DicomFileService] 文件读取成功:', fileName, fileSize);
```

**渲染进程日志**:
```typescript
console.log('[DicomFileManager] 注册文件:', filePath);
console.log('[DicomFileManager] 生成imageId:', imageId);
console.log('[MainLayout] 文件处理完成:', fileName);
```

## 5. 性能优化

### 5.1 内存管理

**文件缓存策略**:
```typescript
// 限制缓存文件数量
const MAX_CACHE_SIZE = 10;
private fileCache = new Map<string, FileInfo>();

// 当缓存超过限制时，清理最老的文件
if (this.fileCache.size >= MAX_CACHE_SIZE) {
  const firstKey = this.fileCache.keys().next().value;
  this.fileCache.delete(firstKey);
}
```

**大文件处理**:
```typescript
// 分块读取大文件 (可选)
const CHUNK_SIZE = 1024 * 1024; // 1MB chunks
const fileBuffer = await fs.readFile(filePath);
```

### 5.2 用户体验优化

**加载状态指示**:
```typescript
// 显示详细的加载进度
const [loadingState, setLoadingState] = useState<'reading' | 'processing' | 'rendering' | null>(null);

switch (loadingState) {
  case 'reading':
    return <div>正在读取文件...</div>;
  case 'processing':
    return <div>正在处理DICOM数据...</div>;
  case 'rendering':
    return <div>正在渲染图像...</div>;
}
```

## 6. 安全性考虑

### 6.1 文件类型验证

**严格的文件类型检查**:
```typescript
// 检查文件扩展名
const validExtensions = ['.dcm', '.dicom'];
const fileExt = path.extname(filePath).toLowerCase();
if (!validExtensions.includes(fileExt)) {
  throw new Error('不支持的文件格式');
}

// 检查DICOM文件头
const isValidDicom = await validateDicomHeader(arrayBuffer);
if (!isValidDicom) {
  throw new Error('不是有效的DICOM文件');
}
```

### 6.2 路径安全

**防止路径遍历攻击**:
```typescript
import path from 'path';

// 确保路径在允许的目录内
const baseDir = app.getPath('documents');
const resolvedPath = path.resolve(filePath);
if (!resolvedPath.startsWith(baseDir)) {
  throw new Error('不允许访问该路径');
}
```

## 7. 测试策略

### 7.1 单元测试

**DicomFileService测试**:
```typescript
describe('DicomFileService', () => {
  test('应该正确读取有效的DICOM文件', async () => {
    const result = await dicomFileService.readDicomFile('/path/to/test.dcm');
    expect(result.success).toBe(true);
    expect(result.data).toBeDefined();
    expect(result.fileName).toBe('test.dcm');
  });

  test('应该拒绝无效的DICOM文件', async () => {
    const result = await dicomFileService.readDicomFile('/path/to/invalid.txt');
    expect(result.success).toBe(false);
    expect(result.error).toContain('DICOM');
  });
});
```

### 7.2 集成测试

**完整流程测试**:
```typescript
test('用户应该能够选择并渲染本地DICOM文件', async () => {
  // 1. 用户选择文件
  const fileInput = screen.getByLabelText(/选择DICOM文件/i);
  await user.upload(fileInput, testFile);

  // 2. 验证文件处理成功
  await waitFor(() => {
    expect(screen.getByText(/文件已选择/i)).toBeInTheDocument();
  });

  // 3. 验证图像渲染
  await waitFor(() => {
    expect(screen.getByText(/DICOM图像/i)).toBeInTheDocument();
  });
});
```

## 8. 部署和发布

### 8.1 构建配置

**确保包含必要依赖**:
```json
{
  "dependencies": {
    "electron": "^39.2.4",
    "@cornerstonejs/dicom-image-loader": "^4.12.5",
    "dicom-parser": "^1.8.21"
  }
}
```

### 8.2 用户文档

**使用说明**:
1. 点击"选择DICOM文件"按钮
2. 选择本地的.dcm或.dicom文件
3. 等待文件处理完成
4. 查看渲染的DICOM图像
5. 使用工具栏进行图像调整

**支持的格式**:
- .dcm文件 (DICOM P10标准)
- .dicom文件
- 最大文件大小: 1GB (建议)
- 压缩格式: 支持无损压缩

## 9. 总结

### 9.1 技术优势

✅ **完整的本地文件支持**: 无需网络连接，完全离线可用
✅ **安全性保证**: 遵循Electron安全最佳实践
✅ **性能优化**: 内存高效的文件管理
✅ **用户体验**: 清晰的加载状态和错误提示
✅ **可维护性**: 模块化设计，易于扩展

### 9.2 实施建议

1. **分阶段实施**: 先实现核心功能，再优化体验
2. **充分测试**: 重点测试大文件和错误处理
3. **性能监控**: 关注内存使用和渲染性能
4. **用户反馈**: 收集实际使用中的问题和需求

### 9.3 扩展可能

**未来增强功能**:
- 批量文件支持 (多序列DICOM)
- 文件拖拽支持
- 图像测量工具
- 窗宽窗位预设
- 图像格式导出

---

**文档状态**: 待审核
**实施优先级**: 高
**预计完成时间**: 1工作日