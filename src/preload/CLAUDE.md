# 导航面包屑: [项目根](../) > preload

# Preload预加载脚本模块

## 📋 概述

预加载脚本模块是Electron安全模型的核心组件，在独立的上下文中运行，充当渲染进程和主进程之间的安全桥梁。通过`contextBridge` API，以类型安全的方式暴露有限的API给渲染进程，确保渲染进程无法直接访问Node.js API。

## 📁 文件结构

```
src/preload/
├── 📄 CLAUDE.md              # 本文档
└── 📄 index.ts               # [核心] 安全通信桥 (78行)
```

## 🎯 核心职责

1. **安全通信** - 在隔离的上下文中安全暴露API
2. **类型安全** - 提供完整的TypeScript类型定义
3. **IPC包装** - 统一处理IPC通信和错误
4. **API限制** - 严格限制渲染进程可访问的API
5. **错误处理** - 提供统一的错误处理机制

## 📖 关键文件详解

### index.ts - 安全通信桥 (78行) ⭐

**职责**: 安全暴露主进程API给渲染进程

**核心组件**:

**1. ElectronAPIError类** (13行):
```typescript
export class ElectronAPIError extends Error {
  code: string;
  constructor(message: string, code: string) {
    super(message);
    this.name = 'ElectronAPIError';
    this.code = code;
  }
}
```

**用途**:
- 包装IPC通信错误
- 提供错误代码便于调试
- 统一错误格式

**2. IPC处理器包装器** (26行):
```typescript
function createIPCHandler(channel: string) {
  return async (...args: unknown[]) => {
    const response = await ipcRenderer.invoke(channel, ...args);
    if (!response.success) {
      throw new ElectronAPIError(response.error || 'Unknown error', 'IPC_ERROR');
    }
    return response.data;
  };
}
```

**工作流程**:
1. 接收渲染进程调用
2. 通过`ipcRenderer.invoke`转发给主进程
3. 接收主进程响应
4. 检查响应格式
5. 成功时返回数据，失败时抛出错误

**响应格式规范**:
```typescript
// 主进程成功响应
{
  success: true,
  data: any
}

// 主进程失败响应
{
  success: false,
  error: string
}
```

**3. ElectronAPI接口定义** (18行):
```typescript
export interface ElectronAPI {
  // Basic functions
  ping: () => Promise<string>;
  getVersion: () => Promise<string>;

  // File system operations
  scanDirectory: (rootPath: string) => Promise<any[]>;
  getDicomFiles: (dirPath: string) => Promise<string[]>;

  // DICOM operations
  readDicomFile: (filePath: string) => Promise<any>;
  sortDicomFiles: (files: any[]) => Promise<any[]>;
  calculateImagePosition: (imageOrientation: number[], imagePosition: number[]) => Promise<number>;
  readAndSort: (filePaths: string[]) => Promise<any[]>;

  // Utility functions
  generateId: () => string;
}
```

**API分类**:

**基础功能**:
- `ping(): Promise<string>` - 连接测试，返回"pong"
- `getVersion(): Promise<string>` - 获取应用版本

**文件系统操作**:
- `scanDirectory(rootPath: string): Promise<any[]>` - 扫描目录结构
- `getDicomFiles(dirPath: string): Promise<string[]>` - 获取DICOM文件列表

**DICOM操作**:
- `readDicomFile(filePath: string): Promise<any>` - 读取单个DICOM文件
- `sortDicomFiles(files: any[]): Promise<any[]>` - 排序DICOM文件数组
- `calculateImagePosition(...)` - 计算图像位置信息
- `readAndSort(filePaths: string[]): Promise<any[]>` - 读取并排序文件序列

**工具函数**:
- `generateId(): string` - 生成唯一ID (客户端生成，无需IPC)

**4. contextBridge暴露** (15行):
```typescript
contextBridge.exposeInMainWorld('electronAPI', {
  // Basic functions
  ping: createIPCHandler('ping'),
  getVersion: createIPCHandler('get-version'),

  // File system operations
  scanDirectory: createIPCHandler('filesystem:scanDirectory'),
  getDicomFiles: createIPCHandler('filesystem:getDicomFiles'),

  // DICOM operations
  readDicomFile: createIPCHandler('filesystem:readDicomFile'),
  sortDicomFiles: createIPCHandler('dicom:sortDicomFiles'),
  calculateImagePosition: createIPCHandler('dicom:calculateImagePosition'),
  readAndSort: createIPCHandler('dicom:readAndSort'),

  // Utility functions
  generateId: () => `id-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
} as ElectronAPI);
```

**5. 全局类型声明** (4行):
```typescript
declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
```

**IPC频道命名规范**:
```
基础功能: 'ping', 'get-version'
文件系统: 'filesystem:*'
DICOM处理: 'dicom:*'
```

## 🔒 安全机制

### 1. 进程隔离

**配置** (主进程 `index.ts`):
```typescript
webPreferences: {
  contextIsolation: true,    // 启用上下文隔离
  nodeIntegration: false,     // 禁用Node集成
  preload: path.join(__dirname, '../preload/index.js'),
  // ...
}
```

**效果**:
- 渲染进程在独立上下文运行
- 无法访问Node.js全局对象
- 无法直接调用原生API

### 2. API白名单

**严格限制暴露的API**:
```typescript
// 只暴露必要的API
contextBridge.exposeInMainWorld('electronAPI', {
  scanDirectory: createIPCHandler('filesystem:scanDirectory'),
  // ... 其他必要API
});
```

**未暴露的API**:
- ❌ 文件系统直接访问
- ❌ 子进程管理
- ❌ 原生菜单操作
- ❌ 系统剪贴板
- ❌ 通知API

### 3. 输入验证

**IPC处理器包装**:
```typescript
function createIPCHandler(channel: string) {
  return async (...args: unknown[]) => {
    // args 被传递给主进程，由主进程验证
    const response = await ipcRenderer.invoke(channel, ...args);
    // 响应验证
    if (!response.success) {
      throw new ElectronAPIError(response.error || 'Unknown error', 'IPC_ERROR');
    }
    return response.data;
  };
}
```

### 4. 错误隔离

**错误包装**:
```typescript
try {
  const result = await window.electronAPI.scanDirectory('/some/path');
  // 成功处理
} catch (error) {
  if (error instanceof ElectronAPIError) {
    console.error('IPC Error:', error.code, error.message);
  } else {
    console.error('Unknown error:', error);
  }
}
```

**错误类型**:
- `ElectronAPIError` - IPC通信错误
- `Error` - 其他未知错误

## 🔌 使用示例

### 渲染进程调用

**基础调用**:
```typescript
// 检查连接
const result = await window.electronAPI.ping(); // 返回 "pong"

// 获取版本
const version = await window.electronAPI.getVersion(); // 返回 "1.0.0"
```

**文件系统操作**:
```typescript
// 扫描目录
const directories = await window.electronAPI.scanDirectory('/path/to/scan');

// 获取DICOM文件
const dicomFiles = await window.electronAPI.getDicomFiles('/path/to/dir');
```

**DICOM操作**:
```typescript
// 读取单个DICOM文件
const dicomData = await window.electronAPI.readDicomFile('/path/to/file.dcm');

// 读取并排序多个文件
const sortedSequences = await window.electronAPI.readAndSort(filePaths);
```

**错误处理**:
```typescript
try {
  const data = await window.electronAPI.readDicomFile('invalid/path.dcm');
} catch (error) {
  if (error instanceof ElectronAPIError) {
    // 处理IPC错误
    console.error('IPC Error:', error.message, error.code);
    setError(error.message);
  } else {
    // 处理其他错误
    console.error('Unknown error:', error);
  }
}
```

### TypeScript类型支持

**自动类型提示**:
```typescript
// TypeScript会自动推断返回类型
const version: string = await window.electronAPI.getVersion();

// 数组类型
const directories: any[] = await window.electronAPI.scanDirectory('/path');

// 对象类型
const dicomData: any = await window.electronAPI.readDicomFile('/path/file.dcm');
```

## 🧪 测试

### 测试策略

**1. 模拟IPC调用**:
```typescript
import { contextBridge } from 'electron';

describe('preload API', () => {
  it('should expose ping API', () => {
    expect(window.electronAPI.ping).toBeDefined();
    expect(typeof window.electronAPI.ping).toBe('function');
  });

  it('should expose generateId API', () => {
    const id = window.electronAPI.generateId();
    expect(typeof id).toBe('string');
    expect(id).toMatch(/^id-\d+-[a-z0-9]+$/);
  });
});
```

**2. 类型检查测试**:
```typescript
// 确保API接口正确
const api: ElectronAPI = window.electronAPI;
expect(api.ping).toBeDefined();
expect(api.scanDirectory).toBeDefined();
// ... 其他API检查
```

### 测试环境

**JSDOM配置**:
```typescript
// vitest.config.ts
export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts']
  }
});
```

**全局类型声明**:
```typescript
// src/test/global.d.ts
export {};

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
```

## 📦 依赖关系

### 外部依赖
- `electron` - 核心Electron模块
  - `contextBridge` - 上下文桥接API
  - `ipcRenderer` - IPC渲染进程API

### 内部依赖
- `src/main/ipc/` - 主进程IPC处理器
- `src/renderer/` - 渲染进程API调用方
- `src/types/electron.d.ts` - Electron类型扩展

### 编译配置
```json
// tsconfig.json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "node",
    "types": ["node"]
  },
  "include": ["src/preload/**/*"]
}
```

## 🚀 性能优化

### 已实现优化

1. **函数绑定**:
```typescript
// 预绑定IPC处理器，避免重复创建
ping: createIPCHandler('ping'),
```

2. **错误快速路径**:
```typescript
// 直接检查success标志位
if (!response.success) {
  throw new Error(response.error);
}
return response.data;
```

3. **客户端工具函数**:
```typescript
// generateId在客户端直接生成，无需IPC调用
generateId: () => `id-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
```

### 潜在优化点

1. **API缓存** - 缓存不常变化的API响应
2. **批量调用** - 支持单个IPC调用批量操作
3. **异步队列** - 队列化管理高频率IPC调用
4. **Promise池** - 重用Promise对象减少GC压力

## 🔄 IPC通信流程

### 调用链

```mermaid
sequenceDiagram
    participant R as 渲染进程
    participant P as Preload脚本
    participant M as 主进程
    participant S as 系统服务

    R->>P: window.electronAPI.ping()
    P->>M: ipcRenderer.invoke('ping')
    M->>S: 执行ping操作
    S-->>M: 返回结果
    M-->>P: { success: true, data: 'pong' }
    P->>P: 检查响应
    P-->>R: 'pong'

    Note over R,P: 错误处理流程
    R->>P: window.electronAPI.scanDirectory('/invalid')
    P->>M: ipcRenderer.invoke('filesystem:scanDirectory')
    M->>S: 扫描目录
    S-->>M: 错误
    M-->>P: { success: false, error: '目录不存在' }
    P->>P: 抛出ElectronAPIError
    P-->>R: 抛出异常
```

## 🐛 常见问题

### Q: window.electronAPI未定义？
A:
1. 检查主进程`contextIsolation`是否启用
2. 确认preload脚本路径正确
3. 验证`exposeInMainWorld`调用成功
4. 查看控制台是否有加载错误

### Q: IPC调用超时？
A:
1. 增加IPC调用超时时间
2. 检查主进程是否正确响应
3. 使用try/catch捕获错误
4. 查看Electron日志

```typescript
// 添加超时控制
const timeoutPromise = new Promise((_, reject) => {
  setTimeout(() => reject(new Error('IPC timeout')), 10000);
});

await Promise.race([
  window.electronAPI.scanDirectory('/path'),
  timeoutPromise
]);
```

### Q: TypeScript提示electronAPI不存在？
A:
1. 在`src/types/electron.d.ts`中添加声明
2. 或者在组件文件顶部添加:
```typescript
declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
```

### Q: 如何添加新的API？
A:
1. 在`src/main/ipc/`添加处理器
2. 在`src/main/ipc/index.ts`注册
3. 在`src/preload/index.ts`暴露API:
```typescript
contextBridge.exposeInMainWorld('electronAPI', {
  // 现有API
  myNewAPI: createIPCHandler('my-new-channel')
} as ElectronAPI);
```
4. 更新`ElectronAPI`接口类型

### Q: 渲染进程无法访问Node.js API？
A:
这是预期行为！预加载脚本的目的就是：
- ✅ 防止渲染进程直接访问Node.js
- ✅ 只暴露必要的API
- ✅ 通过IPC安全通信

如果需要Node.js功能，应该：
1. 在主进程实现
2. 通过IPC暴露给渲染进程

## 📝 开发规范

### API设计规范

1. **异步优先**:
```typescript
// 好的API设计
async function myAPI(): Promise<ReturnType> { ... }

// 避免同步阻塞
function myAPISync(): ReturnType { ... } // 避免
```

2. **错误处理**:
```typescript
// 使用ElectronAPIError
throw new ElectronAPIError('Error message', 'ERROR_CODE');
```

3. **类型安全**:
```typescript
// 完整的TypeScript接口
interface ElectronAPI {
  myAPI: (param: ParamType) => Promise<ReturnType>;
}
```

### 安全最佳实践

1. **最小权限原则**:
   - 只暴露必要的API
   - 不暴露系统级API
   - 严格参数验证

2. **输入验证**:
```typescript
// 主进程验证输入
if (!filePath || typeof filePath !== 'string') {
  return { success: false, error: 'Invalid file path' };
}
```

3. **响应格式统一**:
```typescript
// 统一响应格式
{ success: boolean, data?: any, error?: string }
```

## 📊 API统计

| 类别 | API数量 | 描述 |
|------|---------|------|
| 基础功能 | 2 | ping, getVersion |
| 文件系统 | 2 | scanDirectory, getDicomFiles |
| DICOM处理 | 4 | readDicomFile, sortDicomFiles, calculateImagePosition, readAndSort |
| 工具函数 | 1 | generateId |
| **总计** | **9** | - |

## 🔗 相关链接

- [Electron contextBridge文档](https://electronjs.org/docs/api/context-bridge)
- [Electron IPC文档](https://electronjs.org/docs/api/ipc-renderer)
- [Electron安全文档](https://electronjs.org/docs/tutorial/security)
- [TypeScript接口文档](https://www.typescriptlang.org/docs/handbook/interfaces.html)

---

**最后更新**: 2025-11-29 11:42:22
**模块版本**: v1.0.0
