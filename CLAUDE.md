# 医疗数据标记工具 - 项目概览

> **文档版本**: v1.0.5
> **最后更新**: 2025-12-19 14:30:00
> **项目版本**: v1.0.2
> **许可证**: MIT

## 📋 项目简介

医疗数据标记工具是一个基于 **Electron + React + TypeScript + DICOM** 的专业医学影像标注系统，采用现代化技术栈开发，提供直观的用户界面和强大的DICOM文件处理能力。

**技术栈**: Electron 39, React 18, TypeScript 5, Vite 5, Cornerstone3D

---

## 📝 变更记录 (Changelog)

### v1.0.5 (2025-12-19)
- ✨ 新增删除病例文件夹功能
  - 右键菜单支持删除第三级病例目录
  - 删除确认对话框（显示病例信息、文件数、标注状态）
  - 实时进度条（三阶段：扫描、删除、清理）
  - 完整的路径安全验证（防止误删系统目录）
  - 自动刷新病例列表
- 🔒 安全机制：仅允许删除第三级目录（workDir/modalityType/caseId）
- 📝 新增文件系统服务单元测试（10个测试用例全部通过）

### v1.0.4 (2025-12-19)
- ✨ 新增模块结构 Mermaid 图（可点击导航）
- ✨ 新增模块级文档面包屑导航
- 📝 完善 `.claude/index.json` 扫描元数据
- 📝 更新项目统计信息与覆盖率报告

### v1.0.3 (2025-12-18)
- ✅ 完成阶段5: JSON语法修复功能
  - 四级修复链（jsonrepair → 备份恢复 → 正则提取 → 重置）
  - 前端RepairNotice组件集成
  - 20个单元测试全部通过
- 📝 更新文档至最新状态

### v1.0.2 (2025-12-17)
- ✅ 完成阶段4: JSON格式兼容性功能
  - JSON格式检测与自动转换
  - 备份与恢复机制
  - 前端ConversionNotice组件
  - 单元测试覆盖率90%+

### v1.0.1 (2025-12-11)
- 🐛 修复WebGL上下文泄漏问题
- ✨ 添加WebGL测试工具
- 📝 优化DICOM查看器文档

### v1.0.0 (2025-12-07)
- ✅ 完成阶段3: 病例标注功能
- ✅ 完成阶段2: 核心功能开发
- ✅ 完成阶段1: 基础架构搭建

---

## 🏗️ 系统架构

### 整体架构图

```mermaid
graph TB
    subgraph "用户界面层"
        UI[React 渲染进程]
        CMP[UI组件]
        ST[状态管理 Zustand]
    end

    subgraph "安全通信层"
        PB[Preload 脚本]
        CB[contextBridge]
    end

    subgraph "Electron 核心层"
        MP[主进程]
        IPC[IPC 通信]
        FS[文件系统]
    end

    subgraph "DICOM 处理层"
        DS[DICOM 服务]
        DV[DICOM 查看器]
        CW[Cornerstone3D]
    end

    subgraph "数据处理层"
        JCS[JSON兼容性服务]
        JRS[JSON修复服务]
        CAS[病例标注服务]
    end

    UI --> PB
    CMP --> ST
    ST --> PB
    PB --> CB
    CB --> IPC
    IPC --> MP
    MP --> FS
    MP --> DS
    MP --> JCS
    MP --> JRS
    MP --> CAS
    DS --> DV
    DV --> CW

    classDef uiLayer fill:#e1f5fe,stroke:#01579b,stroke-width:2px
    classDef commLayer fill:#f3e5f5,stroke:#4a148c,stroke-width:2px
    classDef coreLayer fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px
    classDef dicomLayer fill:#fff3e0,stroke:#e65100,stroke-width:2px
    classDef dataLayer fill:#fce4ec,stroke:#880e4f,stroke-width:2px

    class UI,CMP,ST uiLayer
    class PB,CB,IPC commLayer
    class MP,FS coreLayer
    class DS,DV,CW dicomLayer
    class JCS,JRS,CAS dataLayer
```

### 架构特点

- **进程隔离**: 主进程和渲染进程完全隔离，确保安全性
- **类型安全**: 全栈TypeScript严格模式，减少运行时错误
- **模块化设计**: 清晰的分层架构和模块边界
- **状态集中**: 使用Zustand进行状态管理，简洁高效
- **安全通信**: 通过contextBridge安全暴露API

---

## 📁 项目模块结构

### 模块结构图（可点击导航）

```mermaid
graph TD
    ROOT["📦 medical_data_marker<br/>(项目根)"]

    ROOT --> SRC["📁 src<br/>(源代码)"]
    ROOT --> TESTS["📁 tests<br/>(测试)"]
    ROOT --> CONFIGS["⚙️ 配置文件"]

    SRC --> MAIN["📁 main<br/>(主进程模块)"]
    SRC --> RENDERER["📁 renderer<br/>(渲染进程模块)"]
    SRC --> PRELOAD["📁 preload<br/>(预加载模块)"]
    SRC --> TYPES["📁 types<br/>(类型定义模块)"]

    MAIN --> MAIN_IPC["📁 ipc<br/>(IPC处理器)"]
    MAIN --> MAIN_SVC["📁 services<br/>(业务服务)"]
    MAIN --> MAIN_UTILS["📁 utils<br/>(工具函数)"]

    RENDERER --> REN_COMP["📁 components<br/>(UI组件)"]
    RENDERER --> REN_STORES["📁 stores<br/>(状态管理)"]
    RENDERER --> REN_UTILS["📁 utils<br/>(工具函数)"]
    RENDERER --> REN_DICOM["📁 dicom<br/>(DICOM引擎)"]

    TESTS --> TESTS_UNIT["📁 unit<br/>(单元测试)"]

    click MAIN "src/main/CLAUDE.md" "查看主进程模块文档"
    click RENDERER "src/renderer/CLAUDE.md" "查看渲染进程模块文档"
    click PRELOAD "src/preload/CLAUDE.md" "查看预加载模块文档"
    click TYPES "src/types/CLAUDE.md" "查看类型定义模块文档"

    style ROOT fill:#e1f5fe
    style SRC fill:#fff3e0
    style MAIN fill:#e8f5e9
    style RENDERER fill:#f3e5f5
    style PRELOAD fill:#fce4ec
    style TYPES fill:#e0f2f1
```

### 文件结构详情

```
medical_data_marker/
├── 📄 CLAUDE.md                    # [本文档] 项目AI上下文索引
├── 📄 README.md                    # 项目说明文档
├── 📄 package.json                 # 项目配置和依赖
├── 📄 vite.config.ts              # Vite构建配置
├── 📄 vitest.config.ts            # 测试配置
├── 📄 tsconfig.json               # TypeScript配置
├── 📄 tsconfig.main.json          # 主进程TS配置
├── 📄 tsconfig.preload.json       # 预加载TS配置
├── 📄 tailwind.config.js          # TailwindCSS配置
├── 📄 postcss.config.js           # PostCSS配置
│
├── 📁 .claude/                    # AI上下文元数据
│   └── 📄 index.json              # 扫描结果索引
│
├── 📁 src/                        # 源代码目录
│   ├── 📁 main/                   # ⭐ [模块1] Electron主进程
│   │   ├── 📄 CLAUDE.md          # 主进程模块文档
│   │   ├── 📄 index.ts           # [入口] 应用生命周期管理 (102行)
│   │   ├── 📁 ipc/               # IPC处理器
│   │   │   ├── 📄 index.ts           # IPC注册中心 (70行)
│   │   │   ├── 📄 filesystemHandlers.ts  # 文件系统IPC
│   │   │   ├── 📄 dicomHandlers.ts       # DICOM IPC
│   │   │   ├── 📄 dialogHandlers.ts      # 对话框IPC
│   │   │   ├── 📄 annotationHandlers.ts  # 图像标注IPC (旧)
│   │   │   └── 📄 caseAnnotationHandlers.ts  # 病例标注IPC
│   │   ├── 📁 services/          # 业务服务层
│   │   │   ├── 📄 dicomService.ts            # DICOM文件处理
│   │   │   ├── 📄 dicomFileService.ts        # DICOM文件管理
│   │   │   ├── 📄 fileSystemService.ts       # 文件系统服务
│   │   │   ├── 📄 annotationService.ts       # 图像级标注 (旧)
│   │   │   ├── 📄 caseAnnotationService.ts   # [核心] 病例标注服务
│   │   │   ├── 📄 jsonCompatibilityService.ts # JSON格式兼容性 (阶段4)
│   │   │   └── 📄 jsonRepairService.ts       # JSON语法修复 (阶段5)
│   │   └── 📁 utils/             # 工具函数
│   │       └── 📄 validation.ts      # 输入验证
│   │
│   ├── 📁 renderer/               # ⭐ [模块2] React渲染进程
│   │   ├── 📄 CLAUDE.md          # 渲染进程模块文档
│   │   ├── 📄 main.tsx           # [入口] React应用入口 (43行)
│   │   ├── 📄 App.tsx            # 根组件 (12行)
│   │   ├── 📁 components/        # UI组件层
│   │   │   ├── 📄 MainLayout.tsx         # [核心] 主布局 (150行)
│   │   │   ├── 📄 DicomViewer.tsx        # DICOM查看器
│   │   │   ├── 📄 FileBrowser.tsx        # 文件浏览器
│   │   │   ├── 📄 ImageNavigator.tsx     # 图像导航器
│   │   │   ├── 📄 CaseAnnotationForm.tsx # 病例标注表单
│   │   │   ├── 📄 ConversionNotice.tsx   # JSON格式转换提示 (阶段4)
│   │   │   ├── 📄 RepairNotice.tsx       # JSON语法修复提示 (阶段5)
│   │   │   ├── 📄 CaseHeader.tsx         # 病例头部
│   │   │   ├── 📄 CaseNavigationPanel.tsx # 病例导航面板
│   │   │   ├── 📄 CaseStatsPanel.tsx     # 病例统计面板
│   │   │   ├── 📄 CaseBackupPanel.tsx    # 病例备份面板
│   │   │   ├── 📄 FindingsInput.tsx      # 征象输入
│   │   │   ├── 📄 DiagnosisInput.tsx     # 诊断输入
│   │   │   ├── 📄 ExtraInfoTags.tsx      # 额外信息标签
│   │   │   ├── 📄 HighValueImageSelector.tsx  # 高价值图像选择器
│   │   │   ├── 📄 ContentExtension.tsx   # 内容扩展
│   │   │   ├── 📄 FormActions.tsx        # 表单操作
│   │   │   ├── 📄 JsonEditorWrapper.tsx  # JSON编辑器包装器
│   │   │   ├── 📄 ErrorBoundary.tsx      # 错误边界
│   │   │   ├── 📄 FileSelector.tsx       # 文件选择器
│   │   │   ├── 📄 AnnotationForm.tsx     # 标注表单(旧)
│   │   │   ├── 📄 CompatibilitySettings.tsx  # 兼容性设置
│   │   │   └── 📁 ConfigManager/         # 配置管理器
│   │   │       ├── 📄 ConfigManager.tsx
│   │   │       ├── 📄 TemplateLibrary.tsx
│   │   │       └── 📄 ExtensionSchemaEditor.tsx
│   │   ├── 📁 stores/            # 状态管理层 (Zustand)
│   │   │   ├── 📄 appStore.ts        # 应用状态管理
│   │   │   ├── 📄 dicomStore.ts      # [核心] DICOM状态 (145行)
│   │   │   ├── 📄 caseStore.ts       # 病例状态管理
│   │   │   ├── 📄 annotationStore.ts # 图像标注状态(旧)
│   │   │   └── 📄 configStore.ts     # 配置状态管理
│   │   ├── 📁 dicom/             # DICOM渲染引擎
│   │   │   ├── 📄 index.ts
│   │   │   ├── 📄 DicomRenderer.ts   # WebGL渲染器
│   │   │   ├── 📄 ToolManager.ts     # 工具管理器
│   │   │   └── 📄 interfaces.ts      # 接口定义
│   │   ├── 📁 utils/             # 工具函数层
│   │   │   ├── 📄 index.ts
│   │   │   ├── 📄 cornerstoneInit.ts     # Cornerstone3D初始化
│   │   │   ├── 📄 dicomWorkflow.ts       # DICOM工作流
│   │   │   ├── 📄 dicomFileManager.ts    # DICOM文件管理器
│   │   │   ├── 📄 webglTest.ts           # WebGL测试工具
│   │   │   ├── 📄 ptScalingMetaDataProvider.ts  # PT缩放元数据
│   │   │   ├── 📄 removeInvalidTags.ts   # 移除无效标签
│   │   │   ├── 📄 convertMultiframeImageIds.ts  # 多帧图像ID转换
│   │   │   └── 📄 getPTImageIdInstanceMetadata.ts  # PT图像元数据
│   │   ├── 📁 hooks/             # 自定义Hooks
│   │   │   └── 📄 useElectronAPI.ts
│   │   └── 📁 styles/            # 样式文件
│   │       ├── 📄 index.css
│   │       └── 📄 json-editor.css
│   │
│   ├── 📁 preload/                # ⭐ [模块3] 预加载脚本
│   │   ├── 📄 CLAUDE.md          # 预加载模块文档
│   │   └── 📄 index.ts           # [核心] 安全通信桥 (225行)
│   │
│   ├── 📁 types/                  # ⭐ [模块4] 类型定义
│   │   ├── 📄 CLAUDE.md          # 类型定义模块文档
│   │   ├── 📄 textAnnotation.d.ts    # [核心] 病例标注类型 (731行)
│   │   ├── 📄 app.d.ts               # 应用类型
│   │   ├── 📄 electron.d.ts          # Electron扩展类型
│   │   ├── 📄 store.d.ts             # 状态类型
│   │   ├── 📄 json-editor.d.ts       # JSON编辑器类型
│   │   └── 📄 peer-deps.d.ts         # 依赖类型
│   │
│   ├── 📁 test/                   # 测试工具
│   │   └── 📄 setup.ts           # 测试环境设置
│   │
│   └── 📄 vite-env.d.ts          # Vite环境类型
│
├── 📁 tests/                      # 测试目录
│   └── 📁 unit/                   # 单元测试
│       ├── 📄 appStore.test.ts               # 应用状态测试
│       ├── 📄 caseStore.test.ts              # 病例状态测试
│       ├── 📄 caseAnnotationService.test.ts  # 病例标注服务测试
│       ├── 📄 jsonCompatibilityService.test.ts  # JSON兼容性测试 (阶段4)
│       └── 📄 jsonRepairService.test.ts      # JSON修复测试 (阶段5, 20个测试)
│
├── 📁 scripts/                    # 构建脚本
│   ├── 📄 build-preload.js       # 预加载构建脚本
│   └── 📄 verify-dicom.js        # DICOM验证脚本
│
└── 📁 docs/                       # 文档目录 (可选)
    └── ...                         # 其他文档
```

---

## 🧩 核心模块详解

### 1️⃣ 主进程模块 (`src/main/`)

> **详细文档**: [查看 src/main/CLAUDE.md](src/main/CLAUDE.md)

**职责**: 管理应用生命周期、窗口创建、IPC通信协调、业务服务

**关键文件**:
- `index.ts` (102行) - 应用入口，窗口管理，安全性配置
- `ipc/index.ts` (70行) - IPC处理器注册中心
- `ipc/caseAnnotationHandlers.ts` - 病例标注IPC处理器
- `services/caseAnnotationService.ts` - 病例标注服务
- `services/jsonCompatibilityService.ts` - JSON格式兼容性服务 (阶段4)
- `services/jsonRepairService.ts` - JSON语法修复服务 (阶段5)
- `services/dicomService.ts` - DICOM文件处理服务
- `services/fileSystemService.ts` - 文件系统服务
- `utils/validation.ts` - 输入验证工具

**技术要点**:
- ✅ 启用 `contextIsolation`
- ✅ 禁用 `nodeIntegration`
- ✅ 启用 `webSecurity`
- ✅ 窗口尺寸: 1280x800 (最小 1024x768)

---

### 2️⃣ 渲染进程模块 (`src/renderer/`)

> **详细文档**: [查看 src/renderer/CLAUDE.md](src/renderer/CLAUDE.md)

**职责**: UI渲染、状态管理、用户交互处理

**关键文件**:
- `main.tsx` (43行) - React入口，应用初始化
- `App.tsx` (12行) - 根组件
- `components/MainLayout.tsx` (150行) - 主布局组件
- `components/DicomViewer.tsx` - DICOM查看器
- `components/CaseAnnotationForm.tsx` - 病例标注表单
- `components/ConversionNotice.tsx` - JSON格式转换提示组件 (阶段4)
- `components/RepairNotice.tsx` - JSON语法修复提示组件 (阶段5)
- `stores/dicomStore.ts` (145行) - DICOM状态管理
- `stores/caseStore.ts` - 病例状态管理
- `stores/appStore.ts` - 应用状态管理
- `utils/cornerstoneInit.ts` - Cornerstone3D初始化
- `utils/dicomWorkflow.ts` - DICOM工作流工具

**技术要点**:
- 使用React 18函数式组件
- Zustand状态管理
- Cornerstone3D集成
- TailwindCSS样式

---

### 3️⃣ 预加载脚本模块 (`src/preload/`)

> **详细文档**: [查看 src/preload/CLAUDE.md](src/preload/CLAUDE.md)

**职责**: 安全的IPC通信桥梁

**关键文件**:
- `index.ts` (225行) - contextBridge API暴露

**技术要点**:
- `contextBridge` 安全暴露API
- IPC错误包装处理
- 类型安全的API接口定义

---

### 4️⃣ 类型定义模块 (`src/types/`)

> **详细文档**: [查看 src/types/CLAUDE.md](src/types/CLAUDE.md)

**职责**: 全局TypeScript类型声明

**关键文件**:
- `textAnnotation.d.ts` (731行) - 病例标注类型、转换元数据、修复元数据
- `app.d.ts` - 应用接口类型
- `electron.d.ts` - Electron扩展类型
- `store.d.ts` - Zustand状态类型
- `json-editor.d.ts` - JSON编辑器类型
- `peer-deps.d.ts` - 依赖类型

---

## 🔌 IPC API 接口

### 基础功能
- `ping(): Promise<string>` - 连接测试
- `getVersion(): Promise<string>` - 获取版本

### 文件系统操作
- `scanDirectory(rootPath: string): Promise<any[]>` - 扫描目录
- `getDicomFiles(dirPath: string): Promise<string[]>` - 获取DICOM文件
- `getCaseInfo(casePath: string): Promise<CaseInfo>` - 获取病例详细信息（文件数、大小、标注状态）
- `deleteDirectory(casePath: string, onProgress?: (progress: DeleteProgress) => void): Promise<DeleteResult>` - 删除病例目录（带进度回调）

### DICOM处理
- `readDicomFile(filePath: string): Promise<any>` - 读取DICOM文件
- `sortDicomFiles(files: any[]): Promise<any[]>` - 排序DICOM文件
- `calculateImagePosition(...)`: Promise<number> - 计算图像位置
- `readAndSort(filePaths: string[]): Promise<any[]>` - 读取并排序

### 对话框操作
- `selectDirectory(): Promise<string | null>` - 选择目录
- `getCurrentWorkDir(): Promise<string | null>` - 获取当前工作目录
- `setWorkDir(path: string): Promise<void>` - 设置工作目录
- `selectDicomFile(): Promise<{filePath, fileName} | null>` - 选择DICOM文件

### 病例标注操作
- `createCaseAnnotation(casePath: string, request: any)`: Promise<any> - 创建病例标注
- `getCaseAnnotation(casePath: string)`: Promise<any> - 获取病例标注
- `getCaseAnnotationWithMeta(casePath: string)`: Promise<any> - 获取病例标注（含转换/修复元数据）
- `updateCaseAnnotation(casePath: string, updates: any)`: Promise<any> - 更新病例标注
- `deleteCaseAnnotation(casePath: string)`: Promise<void> - 删除病例标注
- `scanCases(rootPath: string)`: Promise<any[]> - 扫描病例列表
- `scanCasesWithOptions(rootPath: string, options?: any)`: Promise<any> - 带选项扫描
- `cancelScan()`: Promise<void> - 取消扫描
- `searchCaseAnnotations(query: any)`: Promise<any[]> - 搜索病例标注
- `batchUpdateCaseAnnotations(casePaths: string[], updates: any)`: Promise<void> - 批量更新

### 病例导出/导入操作
- `exportCaseAnnotation(casePath: string)`: Promise<string> - 导出单个病例标注
- `exportCasesJSON(casePaths?: string[], query?: any)`: Promise<string> - 批量导出病例标注
- `importCasesJSON(jsonData: string, rootPath?: string)`: Promise<{imported: number; skipped: number}> - 导入病例标注
- `getCaseStats(rootPath?: string)`: Promise<any> - 获取病例统计信息
- `createBackup(rootPath?: string)`: Promise<string> - 创建备份
- `restoreBackup(backupFile: string, rootPath?: string)`: Promise<{restored: number; skipped: number}> - 从备份恢复

### 工具函数
- `generateId(): string` - 生成唯一ID

---

## 🎯 开发进度

| 阶段 | 状态 | 进度 | 完成日期 |
|------|------|------|----------|
| ✅ 阶段1: 基础架构 | 已完成 | 100% | 2025-12-07 |
| ✅ 阶段2: 核心功能 | 已完成 | 100% | 2025-12-07 |
| ✅ 阶段3: 标注功能 | 已完成 | 100% | 2025-12-07 |
| ✅ 阶段4: JSON兼容性功能 | 已完成 | 100% | 2025-12-17 |
| ✅ 阶段5: JSON语法修复功能 | 已完成 | 100% | 2025-12-18 |

### 阶段4完成情况 (JSON格式兼容性功能 - 2025-12-17)
- [x] M1: JSON格式检测与转换核心实现
  - [x] JsonCompatibilityService类实现
  - [x] 格式检测算法（standard/minimal/invalid）
  - [x] 转换引擎与默认值生成
  - [x] 备份与恢复机制
- [x] M2: 后端集成与备份系统
  - [x] 集成到caseAnnotationService
  - [x] 原子文件操作
  - [x] 转换日志系统
- [x] M3: 前端UI组件
  - [x] ConversionNotice转换提示组件
  - [x] 转换元数据状态管理
  - [x] 与CaseAnnotationForm集成
- [x] M4: 测试与文档
  - [x] 单元测试覆盖（90%+覆盖率）
  - [x] 极端场景测试设计
  - [x] 文档更新

**功能特性**:
- 自动检测并转换非标准JSON标注文件
- 保持向后兼容，不影响现有标准格式文件
- 转换前自动备份原始文件
- 提供转换状态提示和详细信息
- 支持批量转换和性能优化
- 完整的审计日志和错误处理

### 阶段5完成情况 (JSON语法修复功能 - 2025-12-18)
- [x] M1: 基础修复服务
  - [x] 安装 jsonrepair 依赖
  - [x] 创建 jsonRepairService.ts 四级修复链
  - [x] 编写 20 个单元测试（全部通过）
- [x] M2: 核心服务集成
  - [x] 在 caseAnnotationService 中添加类型定义
  - [x] 修改 getCaseAnnotationWithMeta 集成修复逻辑
  - [x] 更新 loadAnnotationFromFile 方法
- [x] M3: IPC层同步
  - [x] 更新 textAnnotation.d.ts 类型定义
- [x] M4: 前端状态管理
  - [x] 在 caseStore 中添加 RepairMeta 状态
  - [x] 添加 clearRepairMeta 方法
- [x] M5: 前端UI展示
  - [x] 创建 RepairNotice 组件
  - [x] 集成到 CaseAnnotationForm
- [x] M6: 测试与文档更新
  - [x] 20 个单元测试全部通过
  - [x] 更新 CLAUDE.md 文档

**功能特性 (阶段5)**:
- 四级修复链：jsonrepair → 备份恢复 → 正则提取 → 重置
- 基于 jsonrepair 库自动修复常见JSON语法错误
- 支持修复：末尾逗号、单引号、缺失括号、缺失引号等
- 无法修复时自动保存损坏文件（.corrupted 后缀）
- 提供详细的修复尝试记录和状态提示
- 与阶段4格式兼容性功能协同工作

### 历史优化记录 (布局优化 - 2025-12-07)
- [x] MainLayout重构 - 添加功能开关，隐藏本地文件模式UI
- [x] DicomViewer动态高度 - 支持calc(100vh - 532px)动态计算
- [x] ImageNavigator调整 - 高度从256px调整为400px
- [x] 测试验证 - TypeScript编译通过，构建测试成功
- [x] 代码提交 - 完成所有修改并更新文档

**优化效果**:
- 1920x1080分辨率下DICOM查看器空间提升9.6% (500px → 548px)
- 图像导航器空间提升56.3% (256px → 400px)
- 空间浪费从48%降低到2%

---

## 🛠️ 开发指南

### 快速启动
```bash
npm install
npm run dev  # 一键启动开发环境
```

### 构建生产版本
```bash
npm run build      # 构建应用
npm run electron:build  # 打包应用
```

### 代码检查
```bash
npm run lint           # ESLint检查
npm run type-check     # TypeScript类型检查
npm test              # 运行测试
npm run test:ui       # 测试UI界面
```

### 项目规范
- TypeScript严格模式 ✓
- ESLint + Prettier代码规范 ✓
- 组件函数式编程风格 ✓
- 测试覆盖率 > 80% (目标)
- 实际测试覆盖率: 90%+ (阶段4-5)

---

## 📊 项目统计

- **源代码文件**: 42个 .ts/.tsx 文件
- **主要模块**: 4个核心模块
- **代码行数**: 约5,500行
- **测试文件**: 5个单元测试文件
- **测试覆盖**: 90%+ (阶段4-5新增功能)
- **代码质量**: 高 (类型安全 + 规范)
- **文档覆盖**: 100% (根级 + 4个模块级文档)

### 扫描覆盖率报告

| 类别 | 数量 | 覆盖率 | 备注 |
|------|------|--------|------|
| 源代码文件 | 42/42 | 100% | 全部扫描 |
| 模块文档 | 5/5 | 100% | 根级 + 4个模块 |
| 测试文件 | 5/5 | 100% | 单元测试全覆盖 |
| 配置文件 | 8/8 | 100% | 构建、测试、样式配置 |
| 关键服务 | 8/8 | 100% | 所有业务服务已扫描 |

---

## 🚀 核心技术栈

| 类别 | 技术 | 版本 | 用途 |
|------|------|------|------|
| 桌面应用 | Electron | ^39.2.4 | 跨平台桌面应用框架 |
| 前端框架 | React | ^18.2.0 | UI渲染 |
| 语言 | TypeScript | ^5.3.3 | 类型安全 |
| 构建工具 | Vite | ^5.0.11 | 快速构建 |
| 样式 | TailwindCSS | ^3.4.1 | 原子化CSS |
| 状态管理 | Zustand | ^4.5.0 | 轻量状态管理 |
| 状态不可变 | Immer | ^10.2.0 | 不可变状态更新 |
| 测试 | Vitest | ^1.1.3 | 单元测试 |
| 测试库 | @testing-library/react | ^14.1.2 | React组件测试 |
| DICOM核心 | @cornerstonejs/core | ^4.12.6 | 医学影像处理核心 |
| DICOM加载器 | @cornerstonejs/dicom-image-loader | ^4.12.6 | DICOM图像加载 |
| DICOM工具 | @cornerstonejs/tools | ^4.12.6 | 医学影像工具集 |
| DICOM解析 | dicom-parser | ^1.8.21 | DICOM文件解析 |
| DICOM操作 | dcmjs | ^0.45.0 | DICOM数据操作 |
| DICOM Web | dicomweb-client | ^0.11.2 | DICOMWeb客户端 |
| JSON修复 | jsonrepair | ^3.13.1 | JSON语法修复 (阶段5) |
| JSON编辑器 | @json-editor/json-editor | ^2.15.2 | 动态表单编辑器 |

---

## 📝 模块级文档导航

### 主要模块
- **[主进程模块 (main)](src/main/CLAUDE.md)** - Electron主进程详解
  包含：应用生命周期、IPC通信、业务服务、JSON处理

- **[渲染进程模块 (renderer)](src/renderer/CLAUDE.md)** - React组件和状态管理
  包含：UI组件、状态管理、DICOM渲染、用户交互

- **[预加载模块 (preload)](src/preload/CLAUDE.md)** - 安全通信桥
  包含：contextBridge、IPC API暴露、类型安全包装

- **[类型定义模块 (types)](src/types/CLAUDE.md)** - TypeScript类型系统
  包含：病例标注类型、元数据类型、状态类型、Electron扩展

### 元数据索引
- **[扫描索引 (.claude/index.json)](.claude/index.json)** - 项目扫描元数据
  包含：模块结构、文件统计、技术栈、开发阶段信息

---

## 🎓 学习资源

### DICOM处理
- [Cornerstone3D文档](https://www.cornerstonejs.org/)
- [DICOM标准](https://www.dicomstandard.org/)
- [dicom-parser文档](https://github.com/cornerstonejs/dicomParser)
- [dcmjs文档](https://github.com/dcmjs-org/dcmjs)

### Electron开发
- [Electron官方文档](https://electronjs.org/docs)
- [安全最佳实践](https://electronjs.org/docs/tutorial/security)
- [进程模型](https://electronjs.org/docs/tutorial/process-model)
- [IPC通信](https://electronjs.org/docs/tutorial/ipc)

### React生态
- [React 18文档](https://reactjs.org/docs)
- [Zustand状态管理](https://github.com/pmndrs/zustand)
- [Immer不可变状态](https://immerjs.github.io/immer/)
- [TailwindCSS文档](https://tailwindcss.com/docs)

### 测试
- [Vitest文档](https://vitest.dev/)
- [Testing Library文档](https://testing-library.com/docs/)

### JSON处理
- [jsonrepair库](https://github.com/josdejong/jsonrepair)
- [JSON Schema](https://json-schema.org/)
- [JSON Editor](https://github.com/json-editor/json-editor)

---

## 🤝 贡献指南

1. Fork 项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

### 开发流程
1. 确保阅读相关模块的 `CLAUDE.md` 文档
2. 遵循TypeScript严格模式和ESLint规范
3. 为新功能编写单元测试（目标覆盖率>80%）
4. 更新相关文档（根级和模块级）
5. 提交前运行 `npm run type-check` 和 `npm test`

---

## 📞 支持与反馈

- 📧 邮箱: dev@medical-marker.com
- 🐛 问题反馈: [GitHub Issues](https://github.com/your-org/medical-data-marker/issues)
- 💬 讨论: [GitHub Discussions](https://github.com/your-org/medical-data-marker/discussions)

---

## 📌 重要提示

- 请使用 **UTF-8** 编码输出代码和文档
- 阅读本地的 `node_modules/@cornerstonejs` 文件夹下的实际库文件，避免API使用错误
- 所有模块都有对应的 `CLAUDE.md` 文档，包含详细的接口、依赖、测试信息
- `.claude/index.json` 包含完整的项目扫描元数据，可用于AI上下文理解

---

**最后更新**: 2025-12-19 10:46:55
**文档版本**: v1.0.4
**维护者**: 医疗数据标记工具开发团队
