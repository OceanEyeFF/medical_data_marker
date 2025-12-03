# 医疗数据标记工具 - 开发文档

## 开发服务器启动指南

### 快速启动

```bash
# 启动完整的开发环境（Vite + Electron）
npm run dev
```

### 单独启动服务

```bash
# 仅启动前端开发服务器
npm run dev:vite

# 仅启动 Electron 应用（需先启动 Vite）
npm run dev:electron
```

### 生产构建

```bash
# 构建项目
npm run build

# 构建并打包为可执行文件
npm run electron:build
```

### 其他命令

```bash
# 代码检查
npm run lint

# 自动修复代码问题
npm run lint:fix

# TypeScript 类型检查
npm run type-check

# 运行测试
npm test

# 测试 UI
npm run test:ui
```

## 启动脚本配置

### package.json 脚本说明

```json
{
  "dev": "concurrently -k \"npm run dev:vite\" \"npm run dev:electron\"",
  "dev:vite": "vite",
  "dev:electron": "wait-on http://localhost:5173 && tsc -b && electron .",
  "build": "tsc -b && node scripts/build-preload.js && vite build"
}
```

**工作流程：**

1. `npm run dev` 启动两个并行进程：
   - Vite 开发服务器 (端口 5173)
   - Electron 应用（等待 Vite 启动后）

2. `dev:electron` 脚本顺序：
   - `wait-on http://localhost:5173` - 等待 Vite 启动
   - `tsc -b` - 编译 TypeScript (main, preload)
   - `electron .` - 启动 Electron

3. `build` 脚本顺序：
   - `tsc -b` - 编译所有 TypeScript
   - `build-preload.js` - 构建预加载脚本
   - `vite build` - 构建前端

### 注意事项

- ✅ **Vite**: 用于前端热重载和开发
- ✅ **TypeScript 编译**: 自动在启动 Electron 前编译后端代码
- ✅ **模块导入**: 所有内部模块导入已添加 `.js` 扩展名以支持 ES 模块

## 项目结构

```
src/
├── main/                 # Electron 主进程
│   ├── index.ts         # 应用入口
│   ├── services/        # 后端服务
│   │   ├── fileSystemService.ts
│   │   └── dicomService.ts
│   ├── ipc/             # IPC 处理器
│   │   ├── index.ts
│   │   ├── filesystemHandlers.ts
│   │   └── dicomHandlers.ts
│   └── utils/           # 工具函数
│       └── validation.ts
├── preload/             # 预加载脚本
│   └── index.ts
├── renderer/            # React 前端
│   ├── components/      # UI 组件
│   ├── stores/          # 状态管理
│   └── utils/           # 前端工具
└── types/               # 类型定义
```

## 开发状态

✅ **阶段 2 核心功能开发完成**

- ✅ 文件系统服务
- ✅ DICOM 处理服务
- ✅ 路径安全验证
- ✅ IPC 通信
- ✅ React UI 组件
- ✅ Cornerstone3D 集成
- ✅ Zustand 状态管理
- ✅ DICOM 工作流程

## 常见问题

### Q: 端口 5173 被占用

A: 清理端口和进程：
```bash
# 方法 1: 清理特定端口
lsof -ti:5173 | xargs kill -9

# 方法 2: 清理所有 Node 进程
killall -9 node
```

### Q: TypeScript 编译错误

A: 运行类型检查：
```bash
npm run type-check
```

### Q: Electron 找不到模块

A: 确保在启动前运行了 `tsc -b`：
```bash
npm run dev  # dev:electron 脚本会自动运行 tsc -b
```

### Q: 模块导入错误

A: 确保内部模块导入包含 `.js` 扩展名：
```typescript
// ✅ 正确
import { someFunction } from './module.js';

// ❌ 错误
import { someFunction } from './module';
```

## 技术栈

- **前端**: React 18 + TypeScript + Vite
- **后端**: Electron + Node.js + TypeScript
- **状态管理**: Zustand
- **医学影像**: Cornerstone3D + dicom-parser
- **构建**: TypeScript Compiler + Vite + electron-builder
