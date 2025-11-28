# 医疗数据标记工具

基于 Electron + React + TypeScript + DICOM 的医学影像标注系统

## 项目简介

这是一个专业的医疗数据标记工具，支持 DICOM 文件的查看、标注和管理。系统采用现代化的前端技术栈，提供直观易用的用户界面。

## 技术栈

- **主进程**: Electron 25
- **渲染进程**: React 18 + TypeScript 5
- **构建工具**: Vite 5
- **样式**: TailwindCSS 3
- **状态管理**: Zustand 4
- **测试**: Vitest + Testing Library
- **代码规范**: ESLint + Prettier

## 开发环境搭建

### 环境要求

- Node.js 18+ LTS
- npm 9+ 或 yarn 1.22+ 或 pnpm 8+

### 安装依赖

```bash
npm install
```

### 快速启动（推荐）

使用一键启动脚本（自动处理编译和启动）：

**Linux/macOS:**
```bash
./dev-start.sh
```

**Windows:**
```cmd
dev-start.bat
```

### 手动启动

如果您需要手动控制步骤：

1. **编译 TypeScript**：
```bash
npx tsc -b
```

2. **编译 preload 脚本**：
```bash
node scripts/build-preload.js
```

3. **启动开发服务器**：
```bash
npm run dev
```

该命令会：
1. 启动 Vite 开发服务器 (http://localhost:5173)
2. 等待服务器启动后启动 Electron 应用
3. 支持热重载

### 构建生产版本

```bash
npm run build
```

打包应用：

```bash
npm run electron:build
```

### 代码检查

```bash
npm run lint
npm run type-check
```

### 运行测试

```bash
npm run test
```

## 项目结构

```
src/
├── main/              # Electron 主进程
│   ├── index.ts       # 主进程入口
│   └── ipc/           # IPC 处理器
│       └── index.ts
├── renderer/          # React 渲染进程
│   ├── main.tsx       # React 入口
│   ├── App.tsx        # 根组件
│   ├── components/    # UI 组件
│   ├── stores/        # Zustand 状态管理
│   ├── utils/         # 工具函数
│   └── styles/        # 样式文件
├── preload/           # 预加载脚本
│   └── index.ts
└── types/             # TypeScript 类型定义
    ├── electron.d.ts
    ├── app.d.ts
    └── store.d.ts
```

## 开发进度

### 阶段 1: 基础架构搭建 ✅

- [x] 项目初始化和依赖安装
- [x] TypeScript 严格模式配置
- [x] Electron 主进程基础架构
- [x] React 渲染进程基础架构
- [x] preload 脚本和 contextBridge 安全机制
- [x] 统一的 IPC 错误处理包装器
- [x] ESLint + Prettier 代码规范配置
- [x] Vite 开发服务器配置
- [x] electron-builder 打包配置
- [x] 基础的状态管理(Zustand)配置
- [x] TailwindCSS 样式系统初始化
- [x] 热重载开发环境搭建
- [x] 基础的单元测试框架搭建
- [x] Git 工作流配置

### 阶段 2: 核心功能开发（进行中）

- [ ] 文件系统服务实现
- [ ] DICOM 处理服务实现
- [ ] Cornerstone3D 集成
- [ ] UI 组件详细实现

### 阶段 3: 标注功能开发（待开始）

- [ ] 标注工具实现
- [ ] 标注数据管理
- [ ] 标注导入导出

### 阶段 4: 高级功能（待开始）

- [ ] 性能优化
- [ ] 插件系统
- [ ] 完整测试覆盖

## IPC API

### 渲染进程可用的 API

```typescript
// 基础功能
ping(): Promise<string>
getVersion(): Promise<string>

// 文件系统操作
scanDirectory(directoryPath: string): Promise<DirectoryInfo>

// DICOM 文件操作
readDicomFile(filePath: string): Promise<DicomFileInfo>

// 工具函数
generateId(): string
```

## 安全特性

- ✅ contextIsolation 已启用
- ✅ nodeIntegration 已禁用
- ✅ webSecurity 已启用
- ✅ 所有 IPC 通信通过 contextBridge 安全暴露
- ✅ 输入验证和错误处理

## 开发指南

### 代码规范

- 使用 TypeScript 严格模式
- 遵循 ESLint 规则
- 使用 Prettier 格式化代码
- 组件采用函数式编程风格

### 测试策略

- 使用 Vitest 进行单元测试
- 使用 Testing Library 进行组件测试
- 保持测试覆盖率 > 80%

### 性能优化

- 使用代码分割
- 懒加载非关键组件
- 合理使用 memo 和 useMemo
- 优化 IPC 调用频率

## 常见问题

### Q: 如何添加新的 IPC 处理器？

A: 在 `src/main/ipc/index.ts` 中添加新的处理器，并在 `src/preload/index.ts` 中暴露相应的 API。

### Q: 如何添加新的 UI 组件？

A: 在 `src/renderer/components/` 目录下创建新的组件文件，并确保在相关页面中导入使用。

### Q: 如何修改样式？

A: 使用 TailwindCSS 类名，详见 `src/renderer/styles/index.css` 中的基础样式配置。

## 许可证

MIT License

## 贡献指南

1. Fork 项目
2. 创建特性分支
3. 提交更改
4. 推送到分支
5. 创建 Pull Request

## 联系方式

如有问题或建议，请提交 Issue。
