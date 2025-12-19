# 更新日志 / Changelog

所有重要的项目变更都会记录在这个文件中。

本项目遵循[语义化版本规范](https://semver.org/lang/zh-CN/)。

---

## [1.1.0] - 2025-12-19

### ✨ 新增功能

#### 🗑️ 病例文件夹删除功能
- **右键菜单组件** (`ContextMenu`)
  - 支持自定义菜单项、图标、分隔线
  - 智能定位，避免超出屏幕边界
  - ESC键和点击外部自动关闭
  - 内存泄漏防护（timeout自动清理）

- **删除确认对话框** (`DeleteConfirmDialog`)
  - 显示病例详细信息（ID、模态、文件数、大小、标注状态）
  - 危险操作警告提示
  - 三阶段进度条（扫描 → 删除 → 清理）
  - **实时速度显示**：文件/秒（保留1位小数）
  - **预计剩余时间**：秒数（上限999999秒）
  - 失败文件列表展示（最多显示5个）
  - 操作成功后自动关闭（3秒延迟）

- **文件浏览器集成** (`FileBrowser`)
  - 右键病例项触发删除菜单
  - 删除成功后自动刷新列表
  - 并发删除保护（防止重复操作）

#### 🚀 后端服务增强
- **文件系统服务** (`fileSystemService`)
  - 递归目录扫描（收集所有文件和子目录）
  - 路径安全验证（系统目录保护、路径遍历防护、深度限制）
  - 删除进度实时回调（IPC事件推送）
  - 病例信息获取（ID、模态、文件数、大小、标注状态）
  - 原子化清理机制（从叶子节点向上删除空目录）

- **IPC通信**
  - `filesystem:getCaseInfo` - 获取病例信息
  - `filesystem:deleteDirectory` - 删除目录
  - `filesystem:delete-progress` - 删除进度事件（IPC事件通道）

- **类型系统**
  - `DeleteProgress` - 删除进度接口
  - `DeleteResult` - 删除结果接口
  - `CaseInfo` - 病例信息接口
  - `fileSystem.d.ts` - 文件系统类型定义文件（90行）

### ⚡ 性能优化

#### 优化1：删除进度实时显示
- 实时计算删除速度（文件/秒）
- 动态预估剩余时间（秒）
- 除零保护（`Math.max(0.001, elapsed)`）
- 速度显示上限（`Math.min(999999, estimatedTime)`）

#### 优化2：删除时终止DCM读取
- 在 `dicomStore` 中添加终止机制（`abortedPaths` Set）
- `dicomWorkflow` 多点检查终止标记（5个检查点）
- 删除操作自动调用 `requestAbort()` 终止DCM读取
- 延迟2秒清除终止标记（避免竞态条件）
- 避免删除过程中浪费资源继续读取即将删除的文件

### 🐛 Bug 修复

#### 静态代码问题修复（6项）
1. **除零保护和速度上限** (`fileSystemService.ts`)
   - 使用 `Math.max(0.001, elapsed)` 防止极快删除导致Infinity
   - 使用 `Math.min(999999, estimatedTime)` 限制最大显示值
   - 确保速度计算在极端情况下的稳定性

2. **延迟清除终止标记** (`dicomStore.ts`)
   - 使用 `setTimeout` 延迟2秒清除终止标记
   - 避免删除操作检查时标记已被清除的竞态条件
   - 给删除操作足够的时间检查终止状态

3. **进度回调失败警告** (`fileSystemService.ts`)
   - 添加 `progressCallbackFailures` 计数器
   - 当失败次数 >= 3 时，在 `result.error` 中添加警告
   - 帮助用户理解进度条冻结的原因

4. **setTimeout 内存泄漏修复** (`DeleteConfirmDialog.tsx`)
   - 使用 `useRef<NodeJS.Timeout | null>` 存储超时ID
   - 在对话框关闭和组件卸载时清理超时
   - 防止手动关闭对话框时的内存泄漏

5. **静默终止处理** (`dicomWorkflow.ts`)
   - 将所有终止检查从 `throw new Error()` 改为 `console.log + return`
   - 用户主动终止不再显示错误提示
   - 提供更友好的静默终止体验

6. **并发删除保护** (`FileBrowser.tsx`)
   - 在 `handleDeleteClick` 开始处检查 `deleteDialog.visible`
   - 防止快速右键点击导致的多个删除对话框
   - 忽略重复删除请求并输出警告日志

### 🧪 测试增强

- **单元测试覆盖** (`fileSystemService.test.ts`)
  - 337行测试代码
  - 路径验证测试（正常、异常、边界情况）
  - 递归扫描测试（空目录、嵌套目录）
  - 删除逻辑测试（模拟文件系统）
  - 进度回调测试

### 🔒 安全性增强

- **系统目录保护**：禁止删除 `/`, `/home`, `/usr`, `/etc`, `/var`, `/bin`, `/sbin` 等系统关键目录
- **路径遍历防护**：检测并拒绝包含 `..` 的路径
- **深度限制**：仅允许删除第三级目录（病例级目录）
- **二次确认机制**：显示详细信息和危险警告，要求用户明确确认

### 📊 代码统计

```
13 files changed
+1666 insertions
-15 deletions
```

**新增文件（4个）**：
- `src/renderer/components/ContextMenu.tsx` (212行)
- `src/renderer/components/DeleteConfirmDialog.tsx` (307行)
- `src/types/fileSystem.d.ts` (90行)
- `tests/unit/fileSystemService.test.ts` (337行)

**主要修改文件（5个）**：
- `src/main/services/fileSystemService.ts` (+330行)
- `src/renderer/components/FileBrowser.tsx` (+142行)
- `src/renderer/utils/dicomWorkflow.ts` (+82行)
- `src/renderer/stores/dicomStore.ts` (+62行)
- `src/preload/index.ts` (+49行)

### 🎯 技术改进

1. **React内存管理**：使用 `useRef` + `useEffect` cleanup 防止 setTimeout 泄漏
2. **状态防护**：基于 `deleteDialog.visible` 状态防止并发操作
3. **错误隔离**：进度回调使用 try-catch 包装，防止单次失败影响整体流程
4. **用户体验**：静默终止处理，用户主动中止不显示错误
5. **性能保护**：除零保护和速度上限，确保极端情况下的稳定性

### 📝 文档更新

- 更新 `README.md` - 添加删除功能说明、更新版本号、更新路线图
- 更新 `CLAUDE.md` - 同步IPC API列表和开发进度

### 🔗 相关提交

```
cd2e946 🐛 fix: 修复删除功能5个静态代码问题
028a568 ✨ feat: 删除时终止DCM数据读取（优化2）
499699c ✨ feat: 删除进度条显示实时速度和预计剩余时间
aa25aed feat: 集成删除功能到文件浏览器
af775d4 feat: 创建删除确认对话框组件
0082ad0 feat: 创建通用右键菜单组件
29808b0 feat: 暴露删除API到渲染进程
73694d1 feat: 注册删除相关IPC处理器
0d323d5 feat: 实现删除目录核心逻辑和进度回调机制
b4d0189 feat: 添加文件系统删除相关类型定义
```

---

## [1.0.0] - 2025-11-29

### ✨ 初始版本

#### 核心功能
- ✅ **病例级标注架构**：三级目录结构，第三级文件夹代表完整病例
- ✅ **DICOM文件支持**：多序列识别、元数据提取、图像位置计算
- ✅ **数据管理**：分布式存储、原子写入、配置预设系统
- ✅ **JSON Schema扩展**：动态扩展标注字段
- ✅ **标注表单**：自然语言描述、高价值图像选择、额外信息标签

#### 技术栈
- Electron 39.2.4 - 跨平台桌面应用框架
- React 18.2.0 - UI渲染
- TypeScript 5.3.3 - 类型安全
- Vite 5.0.11 - 快速构建
- TailwindCSS 3.4.1 - 原子化CSS
- Zustand 4.5.0 - 轻量状态管理
- Cornerstone3D 4.12.6 - 医学影像处理
- dcmjs 0.45.0 - DICOM文件解析

#### 安全特性
- ✅ 进程隔离（主进程/渲染进程）
- ✅ 上下文隔离（contextIsolation）
- ✅ Node.js禁用（nodeIntegration: false）
- ✅ 网络安全（webSecurity: true）
- ✅ IPC安全（统一错误处理）

#### 组件系统
- MainLayout - 主布局组件
- CaseNavigator - 病例导航器
- CaseAnnotationForm - 标注表单
- DicomViewer - DICOM查看器
- ImageNavigator - 图像导航器
- JsonEditorWrapper - JSON编辑器包装器

---

## 版本说明

### 语义化版本规范

本项目遵循 [Semantic Versioning 2.0.0](https://semver.org/)：

- **主版本号 (Major)**：不兼容的API修改
- **次版本号 (Minor)**：向下兼容的功能性新增
- **修订号 (Patch)**：向下兼容的问题修正

### 版本标签

- ✨ 新增功能
- 🐛 Bug修复
- ⚡ 性能优化
- 🔒 安全性改进
- 📚 文档更新
- 🧪 测试增强
- 🎨 UI/UX改进
- ♻️ 代码重构

---

**维护者**: 医疗数据标记工具开发团队
**联系方式**: dev@medical-marker.com
**项目主页**: https://github.com/your-org/medical-data-marker
