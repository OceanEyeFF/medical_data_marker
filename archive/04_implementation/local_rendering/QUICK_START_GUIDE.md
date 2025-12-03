# 本地DICOM渲染 - 快速实施指南

## 概述

本指南提供本地DICOM文件渲染的快速实施方案，基于Electron IPC和Cornerstone3D的`dicomfile`协议，无需HTTP服务器，实现完全的本地文件支持。

## 🎯 核心原理

```mermaid
graph LR
    A[用户选择文件] --> B[主进程读取]
    B --> C[IPC传输数据]
    C --> D[渲染进程创建Blob]
    D --> E[注册到wadouri]
    E --> F[使用dicomfile:协议]
    F --> G[Cornerstone3D渲染]
```

**关键点**:
- 利用`dicomfile:`协议绕过文件系统访问限制
- 通过Blob对象在内存中管理文件
- 利用Cornerstone3D原生支持的wadouri扩展

## 📋 实施清单 (9小时)

### ✅ 阶段1: 核心服务 (4小时)

#### 1. 创建主进程服务 (1小时)
**文件**: `src/main/services/dicomFileService.ts`

```typescript
import fs from 'fs/promises';

export class DicomFileService {
  async readDicomFile(filePath: string) {
    try {
      const fileBuffer = await fs.readFile(filePath);
      const arrayBuffer = fileBuffer.buffer.slice(
        fileBuffer.byteOffset,
        fileBuffer.byteOffset + fileBuffer.byteLength
      );

      // 验证DICM标识
      const header = new Uint8Array(arrayBuffer, 128, 4);
      if (String.fromCharCode(...header) !== 'DICM') {
        throw new Error('不是有效的DICOM文件');
      }

      return {
        success: true,
        data: arrayBuffer,
        fileName: filePath.split(/[\\/]/).pop(),
        fileSize: fileBuffer.byteLength,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '读取失败',
      };
    }
  }
}

export const dicomFileService = new DicomFileService();
```

#### 2. 注册IPC处理器 (30分钟)
**文件**: `src/main/ipc/dicomHandler.ts`

```typescript
import { ipcMain } from 'electron';
import { dicomFileService } from '../services/dicomFileService';

export function registerDicomHandlers() {
  ipcMain.handle('dicom:read-local-file', async (event, filePath: string) => {
    return await dicomFileService.readDicomFile(filePath);
  });
}
```

#### 3. 更新预加载脚本 (30分钟)
**文件**: `src/preload/index.ts`

```typescript
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  readLocalDicomFile: (filePath: string) =>
    ipcRenderer.invoke('dicom:read-local-file', filePath),
});
```

#### 4. 创建文件管理器 (1小时)
**文件**: `src/renderer/utils/dicomFileManager.ts`

```typescript
import wadouri from '@cornerstonejs/dicom-image-loader/dist/esm/imageLoader/wadouri';

export class DicomFileManager {
  private static instance: DicomFileManager;
  private fileCache = new Map<string, { blob: Blob; index: number }>();

  static getInstance() {
    if (!DicomFileManager.instance) {
      DicomFileManager.instance = new DicomFileManager();
    }
    return DicomFileManager.instance;
  }

  registerFile(filePath: string, fileData: ArrayBuffer): string {
    const blob = new Blob([fileData], { type: 'application/dicom' });
    const fileIndex = wadouri.fileManager.add(blob);

    this.fileCache.set(filePath, { blob, index: fileIndex });
    return `dicomfile:${fileIndex}`;
  }

  clearCache() {
    wadouri.fileManager.purge();
    this.fileCache.clear();
  }
}

export const dicomFileManager = DicomFileManager.getInstance();
```

#### 5. 更新类型定义 (30分钟)
**文件**: `src/types/electron.d.ts`

```typescript
interface ElectronAPI {
  readLocalDicomFile: (filePath: string) => Promise<{
    success: boolean;
    data?: ArrayBuffer;
    fileName?: string;
    error?: string;
  }>;
}
```

### ✅ 阶段2: UI组件 (3小时)

#### 6. 更新文件浏览器 (1小时)
**文件**: `src/renderer/components/FileBrowser.tsx`

```typescript
import React from 'react';

export const FileBrowser = ({ onFileSelect }) => {
  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (file) {
      onFileSelect({
        id: crypto.randomUUID(),
        name: file.name,
        path: file.path,
        size: file.size,
      });
    }
  };

  return (
    <div>
      <input
        type="file"
        accept=".dcm,.dicom"
        onChange={handleFileSelect}
      />
    </div>
  );
};
```

#### 7. 更新MainLayout (1.5小时)
**文件**: `src/renderer/components/MainLayout.tsx`

```typescript
import React, { useState } from 'react';
import { FileBrowser } from './FileBrowser';
import { DicomViewer } from './DicomViewer';
import { dicomFileManager } from '../utils/dicomFileManager';

export const MainLayout = () => {
  const [selectedFile, setSelectedFile] = useState(null);

  const handleFileSelect = async (file) => {
    try {
      const result = await window.electronAPI.readLocalDicomFile(file.path);
      if (result.success && result.data) {
        const imageId = dicomFileManager.registerFile(file.path, result.data);
        setSelectedFile({ ...file, imageId });
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      alert(`文件处理失败: ${error.message}`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div className="lg:col-span-1">
        <div className="bg-white p-6 rounded-lg">
          <h2>文件选择</h2>
          <FileBrowser onFileSelect={handleFileSelect} />
          {selectedFile && (
            <div className="mt-4">
              <p>当前文件: {selectedFile.name}</p>
            </div>
          )}
        </div>
      </div>
      <div className="lg:col-span-2">
        <div className="bg-white p-6 rounded-lg">
          <h2>DICOM查看器</h2>
          {selectedFile ? (
            <DicomViewer
              imageId={selectedFile.imageId}
              fileName={selectedFile.name}
            />
          ) : (
            <div className="h-96 flex items-center justify-center text-gray-500">
              请选择DICOM文件
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
```

#### 8. 更新DicomViewer (30分钟)
**文件**: `src/renderer/components/DicomViewer.tsx`

```typescript
import React, { useEffect, useRef, useState } from 'react';
import { initializeCornerstone } from '../utils/cornerstoneInit';

export const DicomViewer = ({ imageId, fileName }) => {
  const viewportRef = useRef(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initViewer = async () => {
      try {
        await initializeCornerstone();
        // TODO: 实现Cornerstone3D图像渲染逻辑
        console.log('图像ID:', imageId);
        setLoading(false);
      } catch (error) {
        console.error('初始化失败:', error);
        setLoading(false);
      }
    };

    if (imageId) {
      initViewer();
    }
  }, [imageId]);

  if (loading) {
    return <div className="h-96 flex items-center justify-center">加载中...</div>;
  }

  return (
    <div>
      <div
        ref={viewportRef}
        className="w-full h-96 bg-black rounded"
      />
    </div>
  );
};
```

### ✅ 阶段3: 测试 (2小时)

#### 9. 功能验证
1. 启动应用
2. 选择本地DICOM文件
3. 检查控制台日志
4. 验证图像显示

## 🔧 关键代码片段

### IPC调用
```typescript
// 读取文件
const result = await window.electronAPI.readLocalDicomFile(filePath);
if (result.success) {
  // 注册到wadouri
  const imageId = dicomFileManager.registerFile(filePath, result.data);
}
```

### 文件注册
```typescript
// 创建Blob
const blob = new Blob([arrayBuffer], { type: 'application/dicom' });

// 注册到fileManager
const fileIndex = wadouri.fileManager.add(blob);

// 生成imageId
const imageId = `dicomfile:${fileIndex}`;
```

### Cornerstone3D渲染 (TODO)
```typescript
// 在DicomViewer中实现
const image = await cornerstone.loadAndCacheImage(imageId);
cornerstone.displayImage(viewportElement, image);
```

## 🐛 常见问题

**Q: 提示"DICM prefix not found"**
A: 文件不是标准DICOM格式，请使用dcm2niix等工具转换

**Q: 渲染失败**
A: 检查Cornerstone3D初始化是否成功，确认imageId格式正确

**Q: 内存占用过高**
A: 实现文件缓存清理机制，及时调用dicomFileManager.clearCache()

## 📊 实施统计

- **新增文件**: 2个
- **修改文件**: 5个
- **总代码行**: ~600行
- **预计时间**: 9小时 (1工作日)
- **难度等级**: 中等

## ✅ 成功标准

- [ ] 能够选择本地DICOM文件
- [ ] 文件读取和验证正常
- [ ] Blob注册成功
- [ ] 生成正确的dicomfile: URL
- [ ] Cornerstone3D初始化无错误
- [ ] 图像渲染正常显示

---

**下一步**: 开始实施核心服务 (DicomFileService)