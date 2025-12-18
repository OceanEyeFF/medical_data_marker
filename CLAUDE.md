# 医疗数据标记工具 - 项目概览

## 📋 项目简介

医疗数据标记工具是一个基于 **Electron + React + TypeScript + DICOM** 的专业医学影像标注系统，采用现代化技术栈开发，提供直观的用户界面和强大的DICOM文件处理能力。

**版本**: v1.0.2
**许可证**: MIT
**技术栈**: Electron 39, React 18, TypeScript 5, Vite 5, Cornerstone3D

## 🏗️ 系统架构

### 整体架构图

```mermaid
graph TB
    subgraph "用户界面层"
        UI[React 渲染进程]
        CMP[UI组件]
        ST[状态管理]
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

    UI --> PB
    CMP --> ST
    ST --> PB
    PB --> CB
    CB --> IPC
    IPC --> MP
    MP --> FS
    MP --> DS
    DS --> DV
    DV --> CW

    classDef uiLayer fill:#e1f5fe,stroke:#01579b,stroke-width:2px
    classDef commLayer fill:#f3e5f5,stroke:#4a148c,stroke-width:2px
    classDef coreLayer fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px
    classDef dicomLayer fill:#fff3e0,stroke:#e65100,stroke-width:2px

    class UI,CMP,ST uiLayer
    class PB,CB,IPC commLayer
    class MP,FS coreLayer
    class DS,DV,CW dicomLayer
```

### 架构特点

- **进程隔离**: 主进程和渲染进程完全隔离，确保安全性
- **类型安全**: 全栈TypeScript严格模式，减少运行时错误
- **模块化设计**: 清晰的分层架构和模块边界
- **状态集中**: 使用Zustand进行状态管理，简洁高效

## 📁 项目模块结构

```
medical_data_marker/
├── 📄 CLAUDE.md                    # 项目AI上下文索引
├── 📄 README.md                    # 项目说明文档
├── 📄 package.json                 # 项目配置和依赖
├── 📄 vite.config.ts              # Vite构建配置
├── 📄 vitest.config.ts            # 测试配置
│
├── 📁 src/                        # 源代码目录
│   ├── 📁 main/                   # [模块] Electron主进程
│   │   ├── 📄 index.ts           # 主进程入口
│   │   ├── 📁 ipc/               # IPC处理器
│   │   └── 📁 services/          # 主进程服务
│   │
│   ├── 📁 renderer/               # [模块] React渲染进程
│   │   ├── 📄 main.tsx           # React入口
│   │   ├── 📄 App.tsx            # 根组件
│   │   ├── 📁 components/        # UI组件
│   │   ├── 📁 stores/            # 状态管理
│   │   └── 📁 utils/             # 渲染进程工具
│   │
│   ├── 📁 preload/                # [模块] 预加载脚本
│   │   └── 📄 index.ts           # 安全通信桥
│   │
│   └── 📁 types/                  # [模块] 类型定义
│       ├── 📄 app.d.ts           # 应用类型
│       ├── 📄 electron.d.ts      # Electron类型
│       └── 📄 store.d.ts         # 状态类型
│
└── 📁 tests/                      # 测试目录
    └── 📁 unit/                   # 单元测试
        ├── 📄 appStore.test.ts   # 状态管理测试
        ├── 📄 jsonCompatibilityService.test.ts   # JSON兼容性服务测试 (阶段4)
        └── 📄 jsonRepairService.test.ts   # JSON语法修复服务测试 (阶段5)
```

## 🔧 核心模块详解

### 1️⃣ 主进程模块 (`src/main/`)

**职责**: 管理应用生命周期、窗口创建、IPC通信协调

**关键文件**:
- `index.ts` (91行) - 应用入口，窗口管理，安全性配置
- `ipc/index.ts` (36行) - IPC处理器注册中心
- `ipc/caseAnnotationHandlers.ts` - 病例标注IPC处理器
- `services/dicomService.ts` - DICOM文件处理服务
- `services/fileSystemService.ts` - 文件系统服务
- `services/jsonCompatibilityService.ts` - JSON格式兼容性服务 (阶段4)
- `services/jsonRepairService.ts` - JSON语法修复服务 (阶段5)
- `services/caseAnnotationService.ts` - 病例标注服务
- `utils/validation.ts` - 输入验证工具

**技术要点**:
- ✅ 启用 `contextIsolation`
- ✅ 禁用 `nodeIntegration`
- ✅ 启用 `webSecurity`
- ✅ 窗口尺寸: 1280x800 (最小 1024x768)

### 2️⃣ 渲染进程模块 (`src/renderer/`)

**职责**: UI渲染、状态管理、用户交互处理

**关键文件**:
- `App.tsx` (12行) - 根组件
- `components/MainLayout.tsx` (150行) - 主布局组件
- `components/DicomViewer.tsx` - DICOM查看器
- `components/FileBrowser.tsx` - 文件浏览器
- `components/ImageNavigator.tsx` - 图像导航器
- `components/CaseAnnotationForm.tsx` - 病例标注表单
- `components/ConversionNotice.tsx` - JSON格式转换提示组件 (阶段4)
- `components/RepairNotice.tsx` - JSON语法修复提示组件 (阶段5)
- `stores/dicomStore.ts` (145行) - DICOM状态管理
- `stores/caseStore.ts` - 病例状态管理
- `stores/appStore.ts` - 应用状态管理
- `utils/dicomWorkflow.ts` - DICOM工作流工具

**技术要点**:
- 使用React 18函数式组件
- Zustand状态管理
- Cornerstone3D集成
- TailwindCSS样式

### 3️⃣ 预加载脚本模块 (`src/preload/`)

**职责**: 安全的IPC通信桥梁

**关键文件**:
- `index.ts` (78行) - contextBridge API暴露

**技术要点**:
- `contextBridge` 安全暴露API
- IPC错误包装处理
- 类型安全的API接口定义

### 4️⃣ 类型定义模块 (`src/types/`)

**职责**: 全局TypeScript类型声明

**关键文件**:
- `app.d.ts` - 应用接口类型
- `electron.d.ts` - Electron扩展类型
- `store.d.ts` - Zustand状态类型

## 🔌 IPC API 接口

### 基础功能
- `ping(): Promise<string>` - 连接测试
- `getVersion(): Promise<string>` - 获取版本

### 文件系统操作
- `scanDirectory(rootPath: string): Promise<any[]>` - 扫描目录
- `getDicomFiles(dirPath: string): Promise<string[]>` - 获取DICOM文件

### DICOM处理
- `readDicomFile(filePath: string): Promise<any>` - 读取DICOM文件
- `sortDicomFiles(files: any[]): Promise<any[]>` - 排序DICOM文件
- `calculateImagePosition(...)`: Promise<number> - 计算图像位置
- `readAndSort(filePaths: string[]): Promise<any[]>` - 读取并排序

### 病例标注操作
- `createCaseAnnotation(casePath: string, request: any)`: Promise<any> - 创建病例标注
- `getCaseAnnotation(casePath: string)`: Promise<any> - 获取病例标注
- `getCaseAnnotationWithMeta(casePath: string)`: Promise<any> - 获取病例标注（含转换元数据）
- `updateCaseAnnotation(casePath: string, updates: any)`: Promise<any> - 更新病例标注
- `deleteCaseAnnotation(casePath: string)`: Promise<void> - 删除病例标注
- `scanCases(rootPath: string)`: Promise<any[]> - 扫描病例列表
- `searchCaseAnnotations(query: any)`: Promise<any[]> - 搜索病例标注
- `exportCaseAnnotation(casePath: string)`: Promise<string> - 导出单个病例标注
- `exportCasesJSON(casePaths?: string[], query?: any)`: Promise<string> - 批量导出病例标注
- `importCasesJSON(jsonData: string, rootPath?: string)`: Promise<{imported: number; skipped: number}> - 导入病例标注
- `getCaseStats(rootPath?: string)`: Promise<any> - 获取病例统计信息
- `createBackup(rootPath?: string)`: Promise<string> - 创建备份
- `restoreBackup(backupFile: string, rootPath?: string)`: Promise<{restored: number; skipped: number}> - 从备份恢复

### 工具函数
- `generateId(): string` - 生成唯一ID

## 🎯 开发进度

| 阶段 | 状态 | 进度 |
|------|------|------|
| ✅ 阶段1: 基础架构 | 已完成 | 100% |
| ✅ 阶段2: 核心功能 | 已完成 | 100% |
| ✅ 阶段3: 标注功能 | 已完成 | 100% |
| ✅ 阶段4: JSON兼容性功能 | 已完成 | 100% |
| ✅ 阶段5: JSON语法修复功能 | 已完成 | 100% |

### 阶段2完成情况
- [x] 文件系统服务实现
- [x] DICOM处理服务实现
- [x] Cornerstone3D集成
- [x] UI组件详细实现

### 阶段4完成情况 (JSON格式兼容性功能 - 2025-12-17)
- [x] 阶段1: JSON格式检测与转换核心实现
  - [x] JsonCompatibilityService类实现
  - [x] 格式检测算法（standard/minimal/invalid）
  - [x] 转换引擎与默认值生成
  - [x] 备份与恢复机制
- [x] 阶段2: 后端集成与备份系统
  - [x] 集成到caseAnnotationService
  - [x] 原子文件操作
  - [x] 转换日志系统
- [x] 阶段3: 前端UI组件
  - [x] ConversionNotice转换提示组件
  - [x] 转换元数据状态管理
  - [x] 与CaseAnnotationForm集成
- [x] 阶段4: 测试与文档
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
```

### 项目规范
- TypeScript严格模式 ✓
- ESLint + Prettier代码规范 ✓
- 组件函数式编程风格 ✓
- 测试覆盖率 > 80% (目标)

## 📊 项目统计

- **源代码文件**: 32个 .ts/.tsx 文件
- **主要模块**: 4个核心模块
- **代码行数**: 约4,500行 (估算)
- **测试覆盖**: 90%+ (JSON兼容性功能)
- **代码质量**: 高 (类型安全 + 规范)

## 🚀 核心技术栈

| 类别 | 技术 | 版本 | 用途 |
|------|------|------|------|
| 桌面应用 | Electron | ^39.2.4 | 跨平台桌面应用框架 |
| 前端框架 | React | ^18.2.0 | UI渲染 |
| 语言 | TypeScript | ^5.3.3 | 类型安全 |
| 构建工具 | Vite | ^5.0.11 | 快速构建 |
| 样式 | TailwindCSS | ^3.4.1 | 原子化CSS |
| 状态管理 | Zustand | ^4.5.0 | 轻量状态管理 |
| 测试 | Vitest | ^1.1.3 | 单元测试 |
| DICOM | Cornerstone3D | ^4.12.5 | 医学影像处理 |
| DICOM解析 | dicom-parser | ^1.8.21 | DICOM文件解析 |

## 📝 文档导航

### 模块级文档
- [主进程模块](src/main/CLAUDE.md) - Electron主进程详解
- [渲染进程模块](src/renderer/CLAUDE.md) - React组件和状态管理
- [预加载模块](src/preload/CLAUDE.md) - 安全通信桥
- [类型定义模块](src/types/CLAUDE.md) - TypeScript类型系统

### 开发文档
- [架构设计](docs/architecture.md) - 详细架构设计
- [API文档](docs/api.md) - IPC API详细说明
- [开发指南](docs/development.md) - 开发规范和最佳实践

## 🎓 学习资源

### DICOM处理
- [Cornerstone3D文档](https://www.cornerstonejs.org/)
- [DICOM标准](https://www.dicomstandard.org/)

### Electron开发
- [Electron官方文档](https://electronjs.org/docs)
- [安全最佳实践](https://electronjs.org/docs/tutorial/security)

### React生态
- [React 18文档](https://reactjs.org/docs)
- [Zustand状态管理](https://github.com/pmndrs/zustand)

## 🤝 贡献指南

1. Fork 项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

## 📞 支持与反馈

- 📧 邮箱: dev@medical-marker.com
- 🐛 问题反馈: [GitHub Issues](https://github.com/your-org/medical-data-marker/issues)
- 💬 讨论: [GitHub Discussions](https://github.com/your-org/medical-data-marker/discussions)

---

**最后更新**: 2025-12-18 14:15:00
**文档版本**: v1.0.3
- 请使用utf-8的coding输出代码和文档
- 阅读本地的 `node_modules/@cornerstonejs` 文件夹下的实际库文件，再考虑做更深入的分析，避免出现API和使用方法上的幻想。