# 本地DICOM渲染方案设计

## 核心思路

**利用Electron IPC + Cornerstone3D的dicomfile协议**，完全在本地实现DICOM文件访问，无需HTTP服务器或网络依赖。该方案基于分层架构设计，通过类型安全的API接口和完善的错误处理机制，确保临床级的可靠性和性能。

## 🎯 技术路径

```
用户选择文件 → 主进程读取验证 → IPC安全传输 → 渲染进程创建Blob → 注册到wadouri → Cornerstone3D渲染
```

## 📋 架构设计

### 分层架构

#### 1. 用户交互层
- **文件选择组件**：支持单文件选择和多文件批量导入
- **图像查看组件**：集成Cornerstone3D视口渲染
- **状态管理**：统一的加载状态、错误处理和用户反馈

#### 2. 数据接入层
- **DicomFileManager**：文件缓存和内存管理
- **ViewportManager**：视口创建和管理（Stack/MPR视口支持）
- **事件总线**：组件间通信和状态同步

#### 3. 通信服务层
- **IPC通信接口**：安全的进程间通信
- **错误处理**：统一的错误类型和异常捕获
- **重试机制**：针对大文件的指数退避重试策略

#### 4. 核心服务层
- **DicomFileService**：文件读取和验证
- **DICOM格式检查**：严格的DICM标识验证
- **安全验证**：路径安全检查和文件大小限制

## 🔧 关键技术点

### 1. IPC通信协议
```typescript
// 类型定义
interface DicomFileResult {
  success: boolean;
  data?: ArrayBuffer;
  fileName?: string;
  fileSize?: number;
  error?: string;
}

// 主进程 → 渲染进程
readLocalDicomFile(filePath: string): Promise<DicomFileResult>
readLocalDicomFiles(filePaths: string[]): Promise<{ success: boolean; files: DicomFileResult[]; error?: string }>

// 安全验证机制
- 文件路径规范化和白名单检查
- DICOM头验证 (DICM标识和文件结构)
- 文件大小限制 (默认1GB，可配置)
- 并发读取控制
```

### 2. Blob注册机制
```typescript
// DicomFileManager核心实现
class DicomFileManager {
  // 注册本地DICOM文件
  registerFile(filePath: string, fileData: ArrayBuffer): string {
    // 创建Blob对象
    const blob = new Blob([fileData], { type: 'application/dicom' });
    
    // 注册到wadouri的fileManager
    const fileIndex = wadouri.fileManager.add(blob);
    
    // 缓存文件信息
    this.fileCache.set(filePath, { blob, index: fileIndex });
    
    // 生成dicomfile:协议的imageId
    return `dicomfile:${fileIndex}`;
  }
  
  // 缓存管理和资源清理
  clearCache(): void; // 清理所有缓存
  removeFile(filePath: string): void; // 移除单个文件
}
```

### 3. ViewportManager实现
```typescript
// 视口管理核心功能
class ViewportManager {
  // 创建Stack视口
  createStackViewport(element: HTMLElement, options?: StackViewportOptions): Viewport;
  
  // 创建MPR视口
  createMPRViewport(element: HTMLElement, options?: MPRViewportOptions): Viewport;
  
  // 窗宽窗位预设
  applyWindowPreset(viewport: Viewport, preset: WindowPreset): void;
  
  // 资源清理
  destroyViewport(viewport: Viewport): void;
}
```

### 4. 完整工作流集成
```typescript
// 端到端工作流示例
async function loadAndRenderDicomFile(filePath: string): Promise<LoadResult> {
  try {
    // 1. 读取文件
    const fileResult = await window.electronAPI.readLocalDicomFile(filePath);
    if (!fileResult.success || !fileResult.data) {
      throw new DICOMLoadError('文件读取失败', fileResult.error);
    }
    
    // 2. 注册文件
    const imageId = dicomFileManager.registerFile(filePath, fileResult.data);
    
    // 3. 加载图像
    const image = await cornerstone.loadAndCacheImage(imageId);
    
    // 4. 获取或创建视口
    const viewport = viewportManager.getOrCreateViewport(element);
    
    // 5. 渲染图像
    viewport.setStack([image], 0);
    viewport.render();
    
    return { success: true, image, imageId };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : '未知错误' };
  }
}
```

## 📊 方案优势

| 特点 | 描述 | 实现方式 |
|------|------|----------|
| ✅ **零服务器** | 无需HTTP服务，避免端口管理 | 完全基于IPC和本地内存 |
| ✅ **原生支持** | 利用Cornerstone3D的dicomfile协议 | 无缝集成现有渲染流程 |
| ✅ **安全隔离** | 遵循Electron最佳实践 | 路径验证和安全上下文隔离 |
| ✅ **高效传输** | 直接内存传输，无磁盘I/O | ArrayBuffer高效传输 |
| ✅ **离线可用** | 完全本地化，无需网络 | 无外部依赖 |
| ✅ **类型安全** | 完整的TypeScript支持 | 严格的接口定义和类型检查 |
| ✅ **错误处理** | 完善的异常捕获和用户反馈 | 统一的错误类型和处理机制 |
| ✅ **重试机制** | 针对大文件的智能重试 | 指数退避策略和批量错误边界 |

## 🔄 对比其他方案

| 方案 | 改动级别 | 架构复杂度 | 实现难度 | 性能开销 | 安全风险 |
|------|----------|------------|----------|----------|----------|
| **本地Blob方案** | 中等 | 低 | 低 | 低 | 低 |
| **HTTP服务器方案** | 高 | 高 | 高 | 中 | 中 |
| **远程数据方案** | 低 | 低 | 低 | 高 | 高 |

## 💡 实施建议

### 分阶段推进

**第一阶段**: 核心功能 (1天)
- DICOM文件服务实现
- IPC通信接口定义
- 文件管理器开发
- 基础类型定义

**第二阶段**: 用户界面 (半天)
- 文件选择组件
- 状态显示和反馈
- 错误处理流程
- 视口管理集成

**第三阶段**: 优化完善 (半天)
- 内存优化和缓存管理
- 大文件支持和分块处理
- 性能监控和日志
- 测试和错误修复

### 错误处理最佳实践

```typescript
// 统一的错误类型
class DICOMLoadError extends Error {
  constructor(
    message: string,
    public code?: string,
    public details?: Record<string, any>
  ) {
    super(message);
    this.name = 'DICOMLoadError';
  }
}

// 错误边界组件
class DicomErrorBoundary extends React.Component {
  // 实现错误捕获和用户友好提示
}
```

### 性能优化策略

1. **内存管理**
   - 限制缓存文件数量和大小
   - 自动清理不活动的资源
   - 使用WeakMap/WeakSet避免内存泄漏

2. **渲染优化**
   - 视口懒加载
   - 渐进式渲染大图像
   - 渲染上下文共享

3. **并发控制**
   - 限制并发读取数量
   - 使用任务队列管理
   - 优先级调度

## 📈 类型定义系统

```typescript
// 核心类型定义
interface DICOMFileInput {
  filePath: string;
  fileName?: string;
  fileSize?: number;
}

interface ImageId {
  id: string;
  type: 'dicomfile' | 'wadouri' | 'wadors';
  metadata?: Record<string, any>;
}

interface LoadResult {
  success: boolean;
  image?: any;
  imageId?: string;
  error?: string;
  warnings?: string[];
}

interface WindowPreset {
  name: string;
  width: number;
  center: number;
  description?: string;
}
```

## ✅ 验证方法

### 功能验证

1. **基本流程验证**
   - 单文件选择和渲染
   - 多文件批量导入
   - 不同尺寸和格式的DICOM文件

2. **边界条件测试**
   - 大文件处理 (500MB+)
   - 损坏的DICOM文件
   - 非DICOM文件的错误处理

3. **性能测试**
   - 加载时间测量
   - 内存占用监控
   - 并发文件处理能力

### 质量保证

- **代码覆盖率**: 目标 >80%
- **类型检查**: 100% TypeScript类型安全
- **错误场景**: 所有异常路径测试
- **用户体验**: 加载状态和错误反馈

## 🎯 核心价值

**对于你的需求"只需要打开dcm图片即可"**：

- ✅ **完全离线**: 无需网络连接，适合各种场景
- ✅ **原生支持**: 符合DICOM标准，临床级可靠性
- ✅ **简单高效**: 技术路径清晰，实现成本低
- ✅ **安全可控**: 遵循安全最佳实践，数据不离开本地
- ✅ **可扩展**: 模块化设计，支持未来功能增强

---

**总结**: 这是目前技术条件下最简洁、可行且安全的本地DICOM渲染方案，通过分层架构设计和完善的错误处理机制，确保了系统的可靠性和性能，同时保持了较低的实现复杂度和维护成本。