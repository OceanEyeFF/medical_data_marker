# 导航面包屑: [项目根](../) > renderer

# React渲染进程模块

## 📋 概述

渲染进程模块是React应用的核心，负责UI渲染、用户交互处理和状态管理。采用现代React 18特性，结合Zustand状态管理和Cornerstone3D医学影像库，实现专业的DICOM查看和标注功能。

## 📁 文件结构

```
src/renderer/
├── 📄 CLAUDE.md              # 本文档
├── 📄 main.tsx               # [入口] React应用入口
├── 📄 App.tsx                # 根组件 (12行)
├── 📁 components/            # UI组件层
│   ├── 📄 MainLayout.tsx     # [核心] 主布局组件 (150行)
│   ├── 📄 DicomViewer.tsx    # DICOM图像查看器 (增强WebGL测试)
│   ├── 📄 FileBrowser.tsx    # 文件浏览器
│   └── 📄 ImageNavigator.tsx # 图像导航器
├── 📁 dicom/                 # [新增] DICOM渲染引擎
│   └── 📄 DicomRenderer.ts   # WebGL上下文清理引擎
├── 📁 stores/                # 状态管理层
│   ├── 📄 appStore.ts        # 应用状态管理
│   └── 📄 dicomStore.ts      # [核心] DICOM状态管理 (145行)
├── 📁 utils/                 # 工具函数层
│   ├── 📄 cornerstoneInit.ts # Cornerstone3D初始化
│   ├── 📄 dicomWorkflow.ts   # DICOM工作流处理
│   ├── 📄 webglTest.ts       # [新增] WebGL测试工具
│   └── 📄 index.ts           # 工具索引
└── 📁 docs/                  # [新增] 文档目录
    ├── 📄 WEBGL_TESTING.md   # WebGL测试指南
    └── 📄 WEBGL_FIX_SUMMARY.md # 修复总结
```

## 🎯 核心职责

1. **UI渲染** - 渲染用户界面组件
2. **交互处理** - 处理用户输入和交互
3. **状态管理** - 使用Zustand管理应用状态
4. **DICOM集成** - 集成Cornerstone3D进行图像渲染
5. **数据流转** - 处理渲染进程与主进程的数据交换

## 📖 关键文件详解

### 1. main.tsx - React入口

**职责**: React应用启动入口

**核心功能**:
- React 18 StrictMode启用
- 渲染根组件到DOM
- 样式导入

```typescript
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

### 2. App.tsx - 根组件 (12行)

**职责**: 应用根组件，最小化实现

**核心功能**:
- 渲染主布局组件
- 提供全局div容器

```typescript
import MainLayout from './components/MainLayout';

function App() {
  return (
    <div className="app">
      <MainLayout />
    </div>
  );
}

export default App;
```

### 3. MainLayout.tsx - 主布局组件 (150行) ⭐

**职责**: 应用主要布局，整合所有功能面板

**布局结构**:
```typescript
<div className="main-layout flex flex-col h-screen bg-gray-100">
  <header>顶部标题栏</header>          // 72-78行
  <div className="content-area flex-1 flex overflow-hidden">
    <FileBrowser />                  // 左侧文件浏览器
    <div className="center-panel">   // 中央DICOM查看器区域
      <div className="panel-header">DICOM 查看器标题</div>
      <DicomViewer />                // 核心查看器组件
      <ImageNavigator />             // 底部图像导航器
    </div>
    <aside className="right-panel">  // 右侧标注面板 (预留)
      <h2>标注面板</h2>
      <div>标注功能将在阶段3实现</div>
    </aside>
  </div>
</div>
```

**状态管理**:
```typescript
const {
  sequences,              // DICOM序列数组
  selectedSequence,       // 当前选中的序列
  currentImageIndex,      // 当前图像索引
  currentImage,          // 当前图像数据
  setSequences,          // 设置序列
  setSelectedSequence,   // 设置选中序列
  setCurrentImageIndex,  // 设置图像索引
  setError,              // 设置错误信息
  loading                // 加载状态
} = useDicomStore();
```

**图像ID生成**:
```typescript
const imageIds = React.useMemo(() => {
  if (!selectedSequence || !selectedSequence.images.length) {
    return [];
  }
  return selectedSequence.images.map(image => `wadouri:${image.filePath}`);
}, [selectedSequence]);
```

**事件处理**:
- `handleSelectDirectory` - 处理目录选择，加载DICOM
- `handleSequenceChange` - 处理序列变化
- `handleImageIndexChange` - 处理图像索引变化

**样式系统**:
- 使用TailwindCSS原子化类
- 响应式布局 (flexbox)
- 深色主题查看器区域
- 统一的间距和色彩系统

### 4. DicomViewer.tsx - DICOM查看器

**职责**: 使用Cornerstone3D渲染DICOM图像

**核心功能**:
- Cornerstone3D集成
- 图像栈渲染
- 交互工具支持
- 错误处理

**技术要点**:
```typescript
// 使用Cornerstone3D查看器
<DicomViewer
  imageIds={imageIds}
  viewportType={Enums.ViewportType.STACK}
  onError={(error) => setCornerstoneError(error.message)}
/>
```

### 5. FileBrowser.tsx - 文件浏览器

**职责**: 浏览和选择DICOM文件目录

**功能**:
- 目录树展示
- 工作目录设置
- 模态选择
- 文件过滤

### 6. ImageNavigator.tsx - 图像导航器

**职责**: 在序列中导航图像

**功能**:
- 序列列表展示
- 图像缩略图
- 导航控制
- 位置指示

### 7. dicomStore.ts - DICOM状态管理 (145行) ⭐

**职责**: 使用Zustand管理DICOM相关状态

**状态结构**:
```typescript
interface DicomState {
  // 目录数据
  modalityDirectories: ModalityDirectory[];   // 模态目录数组
  selectedModality: ModalityDirectory | null; // 选中的模态
  selectedDirId: string | null;               // 选中的目录ID

  // DICOM序列数据
  sequences: DicomSequence[];                 // 序列数组
  selectedSequence: DicomSequence | null;     // 选中的序列
  currentImageIndex: number;                  // 当前图像索引

  // 当前图像
  currentImage: DicomData | null;             // 当前图像数据

  // 状态
  loading: boolean;                           // 加载状态
  error: string | null;                       // 错误信息

  // 操作方法
  setModalityDirectories: (dirs: ModalityDirectory[]) => void;
  setSelectedModality: (modality: ModalityDirectory | null) => void;
  setSelectedDirId: (dirId: string | null) => void;
  setSequences: (sequences: DicomSequence[]) => void;
  setSelectedSequence: (sequence: DicomSequence | null) => void;
  setCurrentImageIndex: (index: number) => void;
  setCurrentImage: (image: DicomData | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
}
```

**数据模型**:

**DicomMetadata** (DICOM元数据):
```typescript
interface DicomMetadata {
  seriesInstanceUID: string;      // 序列实例UID
  seriesDescription: string;       // 序列描述
  instanceNumber: number;          // 实例编号
  imagePosition: number[];         // 图像位置
  imageOrientation: number[];      // 图像方向
  modality: string;                // 模态类型 (CT/MRI/等)
  seriesNumber: number;            // 序列编号
  imageType: string;               // 图像类型
  windowCenter: number[];          // 窗位
  windowWidth: number[];           // 窗宽
  rescaleIntercept: number;        // 重标度截距
  rescaleSlope: number;            // 重标度斜率
}
```

**DicomData** (DICOM数据):
```typescript
interface DicomData {
  filePath: string;               // 文件路径
  metadata: DicomMetadata;        // 元数据
}
```

**DicomSequence** (DICOM序列):
```typescript
interface DicomSequence {
  seriesUID: string;              // 序列UID
  seriesDescription: string;       // 序列描述
  modality: string;               // 模态类型
  images: DicomData[];            // 图像数组
}
```

**状态操作逻辑**:

**setModalityDirectories**: 设置模态目录
```typescript
setModalityDirectories: (dirs) => set({ modalityDirectories: dirs })
```

**setSelectedModality**: 设置选中模态，自动清空相关数据
```typescript
setSelectedModality: (modality) => {
  set({ selectedModality: modality });
  // 清空相关数据
  set({ sequences: [], selectedSequence: null, currentImage: null });
}
```

**setSelectedDirId**: 设置选中目录ID
```typescript
setSelectedDirId: (dirId) => {
  set({ selectedDirId: dirId });
  // 清空相关数据
  set({ sequences: [], selectedSequence: null, currentImage: null });
}
```

**setSequences**: 设置序列，自动选择第一个
```typescript
setSequences: (sequences) => {
  set({ sequences });
  // 自动选择第一个序列
  if (sequences.length > 0) {
    set({ selectedSequence: sequences[0], currentImageIndex: 0 });
    if (sequences[0].images.length > 0) {
      set({ currentImage: sequences[0].images[0] });
    }
  } else {
    set({ selectedSequence: null, currentImage: null });
  }
}
```

**setSelectedSequence**: 设置选中序列，自动重置索引
```typescript
setSelectedSequence: (sequence) => {
  set({
    selectedSequence: sequence,
    currentImageIndex: 0
  });
  // 设置当前图像
  if (sequence && sequence.images.length > 0) {
    set({ currentImage: sequence.images[0] });
  } else {
    set({ currentImage: null });
  }
}
```

**setCurrentImageIndex**: 设置图像索引，边界检查
```typescript
setCurrentImageIndex: (index) => {
  const { selectedSequence } = get();
  if (selectedSequence && index >= 0 && index < selectedSequence.images.length) {
    set({
      currentImageIndex: index,
      currentImage: selectedSequence.images[index]
    });
  }
}
```

### 8. appStore.ts - 应用状态管理

**职责**: 管理应用级状态（非DICOM相关）

**功能**:
- 用户偏好设置
- 主题管理
- 窗口状态

### 9. cornerstoneInit.ts - Cornerstone3D初始化

**职责**: 初始化Cornerstone3D库

**功能**:
- 配置Cornerstone3D
- 设置WADO图像加载器
- 配置工具

### 10. dicomWorkflow.ts - DICOM工作流处理

**职责**: 处理DICOM数据加载和排序工作流

**功能**:
```typescript
export class DicomWorkflow {
  static loadDicomDirectory(
    workDir: string,
    modality: string,
    dirId: string
  ): Promise<void> {
    // 加载DICOM目录
    // 解析文件
    // 排序序列
    // 更新状态
  }
}
```

**工作流程**:
1. 扫描目录获取DICOM文件
2. 并行读取文件元数据
3. 按序列UID分组
4. 按实例编号排序
5. 更新Zustand状态

### 11. index.ts - 工具索引

**职责**: 统一导出工具函数

```typescript
export * from './cornerstoneInit';
export * from './dicomWorkflow';
```

## 🔌 API接口

### 渲染进程调用主进程API

**通过window.electronAPI访问**:
```typescript
// 基础功能
window.electronAPI.ping()
window.electronAPI.getVersion()

// 文件系统
window.electronAPI.scanDirectory(rootPath)
window.electronAPI.getDicomFiles(dirPath)

// DICOM操作
window.electronAPI.readDicomFile(filePath)
window.electronAPI.sortDicomFiles(files)
window.electronAPI.calculateImagePosition(...)
window.electronAPI.readAndSort(filePaths)

// 工具函数
window.electronAPI.generateId()
```

### 组件间通信

**状态管理 (Zustand)**:
```typescript
import { useDicomStore } from './stores/dicomStore';

// 在组件中使用
const { sequences, setSequences } = useDicomStore();
```

**父子组件通信**:
```typescript
// 父组件传递回调
<DicomViewer
  imageIds={imageIds}
  onError={(error) => setCornerstoneError(error.message)}
/>

// 子组件调用
props.onError(error.message);
```

## 🎨 样式系统

### TailwindCSS配置

**基础样式** (`src/renderer/styles/index.css`):
- TailwindCSS基础导入
- 自定义CSS变量
- 全局样式重置

**组件样式**:
```typescript
// 使用TailwindCSS类
<div className="main-layout flex flex-col h-screen bg-gray-100">
  <header className="header-bar bg-white border-b border-gray-200 px-6 py-4">
    <h1 className="text-2xl font-bold text-gray-800">医疗数据标记工具</h1>
  </header>
</div>
```

**主题色系**:
- 主色调: 白色/灰色系
- 查看器: 深色背景 (gray-800/900)
- 成功: 绿色
- 警告: 黄色
- 错误: 红色

## 🧪 测试

### 测试策略

**单元测试** (使用Vitest + Testing Library):
```typescript
// 测试组件
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import App from '../App';

describe('App', () => {
  it('renders main layout', () => {
    render(<App />);
    expect(screen.getByText('医疗数据标记工具')).toBeInTheDocument();
  });
});
```

**状态管理测试**:
```typescript
// 测试Zustand store
import { useDicomStore } from '../stores/dicomStore';

describe('dicomStore', () => {
  it('should set sequences', () => {
    const sequence = { /* ... */ };
    useDicomStore.getState().setSequences([sequence]);
    expect(useDicomStore.getState().sequences).toHaveLength(1);
  });
});
```

### 测试命令
```bash
npm test              # 运行测试
npm run test:ui       # 启动测试UI
```

## 📦 依赖关系

### 核心依赖
- `react` ^18.2.0 - React框架
- `react-dom` ^18.2.0 - React DOM渲染
- `zustand` ^4.5.0 - 状态管理
- `@cornerstonejs/core` ^4.12.5 - Cornerstone3D核心
- `@cornerstonejs/dicom-image-loader` ^4.12.5 - DICOM图像加载器
- `@cornerstonejs/tools` ^4.12.5 - Cornerstone3D工具

### 开发依赖
- `@types/react` ^18.2.48 - React类型定义
- `@types/react-dom` ^18.2.18 - React DOM类型定义
- `@testing-library/react` ^14.1.2 - 组件测试库
- `@testing-library/user-event` ^14.5.1 - 用户事件模拟
- `jsdom` ^23.0.1 - DOM测试环境

### 内部依赖
- `src/preload/index.ts` - IPC API接口
- `src/main/` - 主进程服务
- `src/types/` - TypeScript类型定义

## 🚀 性能优化

### 已实现优化

1. **useMemo缓存**:
```typescript
const imageIds = React.useMemo(() => {
  // 计算逻辑
}, [selectedSequence]);
```

2. **组件拆分**:
- 按功能拆分组件
- 避免不必要的重渲染

3. **状态选择器**:
```typescript
// 避免获取整个store
const selectedSequence = useDicomStore(state => state.selectedSequence);
```

### 潜在优化点

1. **虚拟化长列表** - 使用react-window优化图像列表
2. **图像懒加载** - 按需加载图像数据
3. **Web Worker** - 后台处理计算密集型任务
4. **缓存策略** - 缓存已加载的DICOM数据
5. **代码分割** - 路由级代码分割

## 🔄 数据流

### DICOM加载流程

```mermaid
sequenceDiagram
    participant User
    participant FileBrowser
    participant DicomStore
    participant ElectronAPI
    participant MainProcess
    participant FileSystem

    User->>FileBrowser: 选择目录
    FileBrowser->>DicomStore: setSelectedModality()
    DicomStore->>ElectronAPI: scanDirectory()
    ElectronAPI->>MainProcess: IPC调用
    MainProcess->>FileSystem: 扫描目录
    FileSystem-->>MainProcess: 返回文件列表
    MainProcess->>DicomWorkflow: 读取DICOM
    DicomWorkflow->>ElectronAPI: readAndSort()
    ElectronAPI->>MainProcess: IPC调用
    MainProcess->>DicomService: 解析DICOM
    DicomService-->>MainProcess: 返回序列数据
    MainProcess-->>ElectronAPI: 返回序列
    ElectronAPI-->>DicomStore: 序列数据
    DicomStore->>DicomStore: setSequences()
    DicomStore->>MainLayout: 触发重渲染
    MainLayout->>DicomViewer: 渲染图像
```

## 🐛 常见问题

### Q: 如何添加新的UI组件？
A:
1. 在`src/renderer/components/`创建新文件
2. 使用函数式组件和TypeScript
3. 导入必要的hooks和工具
4. 在相关页面中导入使用

示例:
```typescript
import React from 'react';

interface Props {
  // 定义props
}

function MyComponent(props: Props) {
  return (
    <div className="...">
      {/* 组件内容 */}
    </div>
  );
}

export default MyComponent;
```

### Q: 如何管理组件状态？
A:
1. **本地状态**: 使用`useState`
2. **全局状态**: 使用Zustand store
3. **衍生状态**: 使用`useMemo`
4. **副作用**: 使用`useEffect`

### Q: 如何处理DICOM加载错误？
A:
```typescript
try {
  await DicomWorkflow.loadDicomDirectory(workDir, modality, dirId);
} catch (error) {
  console.error('加载DICOM失败:', error);
  setError(error.message);
}
```

### Q: Cornerstone3D初始化失败？
A:
1. 检查Cornerstone3D是否正确安装
2. 确认WADO URL格式正确
3. 检查网络加载器配置
4. 查看控制台错误信息

### Q: 如何优化大DICOM序列渲染？
A:
1. 使用`useMemo`缓存imageIds
2. 启用视口级别的图像缩放
3. 使用Web Workers处理图像
4. 实现图像懒加载

## 📝 开发规范

### React组件规范

1. **函数式组件**:
```typescript
function ComponentName(): JSX.Element {
  // 组件逻辑
  return <div>...</div>;
}
```

2. **Hooks使用**:
```typescript
// 状态管理
const [state, setState] = useState<StateType>(initialState);

// 副作用
useEffect(() => {
  // 副作用逻辑
}, [dependencies]);

// 缓存
const computedValue = useMemo(() => {
  return computeExpensiveValue(deps);
}, [deps]);
```

3. **TypeScript接口**:
```typescript
interface ComponentProps {
  title: string;
  onAction: () => void;
}

function Component({ title, onAction }: ComponentProps) {
  // ...
}
```

### 状态管理规范

1. **Zustand Store**:
```typescript
interface StoreState {
  data: DataType;
  setData: (data: DataType) => void;
}

export const useStore = create<StoreState>((set) => ({
  data: initialData,
  setData: (data) => set({ data })
}));
```

2. **选择器优化**:
```typescript
// 好: 只选择需要的字段
const name = useStore(state => state.name);

// 避免: 选择整个state
const store = useStore();
```

### 样式规范

1. **TailwindCSS优先**:
```typescript
// 优先使用TailwindCSS类
<div className="flex items-center justify-between p-4">

// 避免内联样式
<div style={{ display: 'flex' }}>
```

2. **一致的颜色系统**:
- 主色: `blue-500`
- 成功: `green-500`
- 警告: `yellow-500`
- 错误: `red-500`

## 🛠️ WebGL上下文清理修复 (v1.0.1)

### 问题描述
在文件夹切换场景中，用户遇到以下问题：
- WebGL上下文警告："Too many active WebGL contexts"
- DicomRenderer多次初始化
- WebGL上下文累积导致资源泄漏

### 修复方案

#### 1. React StrictMode防护
在 `DicomViewer.tsx` 中添加多层防护机制：
```typescript
const [isInitializing, setIsInitializing] = useState(false);

// 多层检查防止重复初始化
if (!elementRef.current || rendererRef.current || isInitializing) {
  return;
}
```

#### 2. WebGL上下文完整清理
在 `DicomRenderer.ts` 中实现：
- **实例跟踪系统**: 使用 `rendererInstances` Set跟踪所有实例
- **唯一引擎ID**: 时间戳 + 随机数生成
- **增强销毁逻辑**: 完整清理WebGL资源
- **延迟缓存管理**: 智能缓存清理策略

#### 3. 测试工具
新增 `webglTest.ts` 提供：
- 自动化WebGL清理测试
- 上下文状态检查
- 压力测试循环

#### 4. UI集成
在 `DicomViewer.tsx` 工具栏添加"WebGL检查"按钮：
- 一键检查WebGL上下文状态
- 手动触发垃圾回收

### 验证结果
- ✅ TypeScript类型检查通过
- ✅ 构建测试成功
- ✅ WebGL上下文无泄漏
- ✅ React StrictMode兼容

### 相关文档
- `docs/WEBGL_TESTING.md` - WebGL测试指南
- `docs/WEBGL_FIX_SUMMARY.md` - 详细修复总结

## 🔗 相关链接

- [React官方文档](https://reactjs.org/docs/)
- [Zustand文档](https://github.com/pmndrs/zustand)
- [Cornerstone3D文档](https://www.cornerstonejs.org/)
- [TailwindCSS文档](https://tailwindcss.com/docs)
- [Testing Library文档](https://testing-library.com/docs/)

---

**最后更新**: 2025-12-11 14:30:00
**模块版本**: v1.0.1 (WebGL修复版)
**主要更新**: WebGL上下文清理修复、React StrictMode兼容、测试工具集成
