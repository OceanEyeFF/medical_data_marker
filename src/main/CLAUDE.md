# 导航面包屑: [项目根](../) > main

# Electron主进程模块

## 📋 概述

主进程模块负责管理Electron应用的整个生命周期，包括窗口管理、IPC通信协调、系统服务集成等核心功能。遵循Electron安全最佳实践，实现了完整的安全隔离机制。

## 📁 文件结构

```
src/main/
├── 📄 CLAUDE.md              # 本文档
├── 📄 index.ts               # [入口] 应用生命周期管理
├── 📁 ipc/                   # IPC通信层
│   ├── 📄 index.ts           # IPC处理器注册中心
│   ├── 📄 filesystemHandlers.ts  # 文件系统IPC处理
│   └── 📄 dicomHandlers.ts       # DICOM IPC处理
└── 📁 services/              # 业务服务层
    ├── 📄 dicomService.ts    # DICOM文件处理服务
    └── 📄 fileSystemService.ts   # 文件系统服务
└── 📁 utils/                 # 工具层
    └── 📄 validation.ts      # 输入验证工具
```

## 🎯 核心职责

1. **应用生命周期管理** - 控制应用启动、关闭、激活流程
2. **窗口管理** - 创建、管理主窗口，处理窗口事件
3. **IPC协调** - 注册和管理渲染进程与主进程间的通信
4. **安全配置** - 实施Electron安全策略
5. **系统集成** - 提供文件系统、DICOM处理等系统级服务

## 📖 关键文件详解

### 1. index.ts - 应用入口 (91行)

**职责**: 应用主入口，管理整体生命周期和窗口创建

**核心功能**:
```typescript
class Application {
  private mainWindow: BrowserWindow | null = null;
  private initializeApp(): void  // 初始化应用
  private createMainWindow(): void  // 创建主窗口
}
```

**窗口配置**:
- 尺寸: 1280x800 (最小 1024x768)
- 标题: "医疗数据标记工具"
- 开发模式: 自动打开DevTools
- 生产模式: 加载本地HTML文件

**安全配置**:
```typescript
webPreferences: {
  contextIsolation: true,      // 启用上下文隔离
  nodeIntegration: false,       // 禁用Node集成
  preload: 'path/to/preload.js',
  webSecurity: true,            // 启用网络安全
  allowRunningInsecureContent: false,
  experimentalFeatures: false
}
```

**安全特性**:
- ✅ 禁用Node.js集成，防止渲染进程访问原生API
- ✅ 启用上下文隔离，预加载脚本在独立上下文
- ✅ 启用网络安全，阻止不安全的外部资源
- ✅ 限制导航，只允许本地开发服务器
- ✅ 外部链接处理，通过shell.openExternal安全打开

**窗口事件**:
- `window-all-closed`: macOS特殊处理，其他平台自动退出
- `activate`: macOS激活时重新创建窗口
- `ready-to-show`: 窗口准备好后显示，避免闪烁
- `web-contents-created`: 限制导航到外部URL

**加载策略**:
- 开发模式: `http://localhost:5173` (Vite开发服务器)
- 生产模式: `file://path/to/dist/index.html`

### 2. ipc/index.ts - IPC注册中心 (36行)

**职责**: 统一注册和管理所有IPC处理器

**核心功能**:
```typescript
export function registerIPCHandlers(): void {
  // 注册文件系统处理器
  registerFileSystemHandlers();

  // 注册DICOM处理器
  registerDicomHandlers();

  // 注册基础功能
  ipcMain.handle('ping', async () => {...});
  ipcMain.handle('get-version', async () => {...});
}
```

**IPC响应格式**:
```typescript
// 成功响应
{ success: true, data: any }

// 失败响应
{ success: false, error: string }
```

**已注册处理器**:
- `ping` - 连接测试
- `get-version` - 获取应用版本
- `filesystem:*` - 文件系统操作 (详见filesystemHandlers.ts)
- `dicom:*` - DICOM处理操作 (详见dicomHandlers.ts)

### 3. ipc/filesystemHandlers.ts - 文件系统IPC处理

**职责**: 处理文件系统的IPC调用

**暴露的API**:
- `scanDirectory(rootPath)` - 扫描目录结构
- `getDicomFiles(dirPath)` - 获取目录中的DICOM文件
- `readDicomFile(filePath)` - 读取DICOM文件
- `sortDicomFiles(files)` - 排序DICOM文件
- `calculateImagePosition(...)` - 计算图像位置
- `readAndSort(filePaths)` - 读取并排序文件组

**安全特性**:
- 输入路径验证
- 错误处理包装
- 异步操作支持

### 4. ipc/dicomHandlers.ts - DICOM处理IPC

**职责**: 处理DICOM相关的IPC调用

**核心功能**:
- DICOM文件解析
- 图像元数据提取
- 序列排序和分组
- 图像位置计算

### 5. services/dicomService.ts - DICOM服务

**职责**: 提供DICOM文件的高层处理逻辑

**功能**:
- 解析DICOM标签
- 提取图像元数据
- 序列重组
- 图像位置和方向计算

### 6. services/fileSystemService.ts - 文件系统服务

**职责**: 封装文件系统操作

**功能**:
- 目录扫描
- 文件查找
- DICOM文件识别
- 文件元数据读取

### 7. utils/validation.ts - 输入验证

**职责**: 提供输入数据验证工具

**功能**:
- 路径验证
- 文件类型检查
- 参数格式验证

## 🔌 IPC API详细

### 基础API

**ping**
```typescript
// 调用
window.electronAPI.ping()

// 返回
Promise<string> // "pong"
```

**getVersion**
```typescript
// 调用
window.electronAPI.getVersion()

// 返回
Promise<string> // "1.0.0"
```

### 文件系统API

**scanDirectory**
```typescript
// 调用
window.electronAPI.scanDirectory(rootPath: string)

// 参数
rootPath: string  // 要扫描的根目录路径

// 返回
Promise<DirectoryInfo[]>
```

**getDicomFiles**
```typescript
// 调用
window.electronAPI.getDicomFiles(dirPath: string)

// 参数
dirPath: string  // 目录路径

// 返回
Promise<string[]>  // DICOM文件路径数组
```

### DICOM API

**readDicomFile**
```typescript
// 调用
window.electronAPI.readDicomFile(filePath: string)

// 参数
filePath: string  // DICOM文件路径

// 返回
Promise<DicomData>
```

**readAndSort**
```typescript
// 调用
window.electronAPI.readAndSort(filePaths: string[])

// 参数
filePaths: string[]  // DICOM文件路径数组

// 返回
Promise<DicomSequence[]>  // 排序后的序列数组
```

## 🔒 安全机制

### 1. 进程隔离
- 主进程和渲染进程完全隔离
- 渲染进程无法直接访问Node.js API
- 所有通信通过IPC安全通道

### 2. 预加载脚本
```typescript
// preload/index.ts
contextBridge.exposeInMainWorld('electronAPI', {
  // 安全暴露API
  scanDirectory: createIPCHandler('filesystem:scanDirectory'),
  // ...
} as ElectronAPI);
```

### 3. 错误处理
```typescript
// IPC包装器
function createIPCHandler(channel: string) {
  return async (...args: unknown[]) => {
    const response = await ipcRenderer.invoke(channel, ...args);
    if (!response.success) {
      throw new ElectronAPIError(response.error, 'IPC_ERROR');
    }
    return response.data;
  };
}
```

### 4. 输入验证
- 所有路径参数验证
- 文件类型检查
- 错误边界处理

## 🧪 测试

### 测试文件
- `tests/unit/` - 单元测试
- 主要测试内容：
  - IPC处理器注册
  - 文件系统服务
  - DICOM服务逻辑
  - 输入验证

### 测试命令
```bash
npm test              # 运行所有测试
npm run test:ui       # 运行测试UI
```

## 📚 依赖关系

### 外部依赖
- `electron` ^39.2.4 - 桌面应用框架
- `path` - 路径处理 (Node.js内置)
- `url` - URL处理 (Node.js内置)

### 内部依赖
- `src/preload/` - 预加载脚本通信
- `src/renderer/` - 渲染进程调用方
- `src/types/` - 类型定义

## 🚀 性能优化

### 已实现优化
1. **异步IPC** - 所有IPC调用使用async/await
2. **错误边界** - 统一的错误处理机制
3. **延迟加载** - 窗口创建延迟到app ready后
4. **资源管理** - 窗口关闭时自动清理

### 潜在优化点
1. IPC调用批量处理
2. 大文件异步读取
3. 缓存常用目录扫描结果
4. Web Worker处理计算密集型任务

## 🐛 常见问题

### Q: 如何添加新的IPC处理器？
A:
1. 在`src/main/ipc/`中创建新的处理器文件
2. 在`src/main/ipc/index.ts`中注册处理器
3. 在`src/preload/index.ts`中暴露对应API
4. 更新TypeScript类型定义

### Q: 主窗口无法显示？
A:
1. 检查`app.whenReady()`是否正确调用
2. 确认`mainWindow.loadURL`或`loadFile`路径正确
3. 检查`ready-to-show`事件监听
4. 查看Electron DevTools错误信息

### Q: IPC调用失败？
A:
1. 确认处理器已在主进程注册
2. 检查渲染进程API调用参数
3. 验证返回的响应格式
4. 查看控制台错误日志

### Q: 如何调试主进程？
A:
1. 启动时添加`--debug`参数
2. 使用`electron --inspect`调试端口
3. 在代码中添加`console.log`
4. 查看Electron日志文件

## 📝 开发规范

### 代码风格
- 使用ES模块 (import/export)
- 严格TypeScript模式
- 异步函数使用async/await
- 统一错误处理

### 错误处理
- 所有IPC处理器必须包装统一格式
- 异步操作使用try/catch
- 错误信息需要本地化
- 记录详细日志

### 安全检查
- 所有用户输入必须验证
- 禁止渲染进程直接访问Node API
- 定期更新Electron版本
- 遵循Electron安全清单

## 🔗 相关链接

- [Electron官方文档](https://electronjs.org/docs)
- [IPC通信指南](https://electronjs.org/docs/tutorial/ipc)
- [安全最佳实践](https://electronjs.org/docs/tutorial/security)
- [主进程API](https://electronjs.org/docs/api/app)
- [BrowserWindow API](https://electronjs.org/docs/api/browser-window)

---

**最后更新**: 2025-11-29 11:42:22
**模块版本**: v1.0.0
