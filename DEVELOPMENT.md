# 开发指南

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 启动开发服务器

```bash
npm run dev
```

这将启动两个进程：
- Vite 开发服务器 (http://localhost:5173)
- Electron 应用

### 3. 构建项目

```bash
npm run build
```

## 开发工作流

### 代码规范

- 使用 TypeScript 严格模式
- 遵循 ESLint 规则：`npm run lint`
- 自动格式化：`npm run lint:fix`
- 类型检查：`npm run type-check`

### 测试

- 运行所有测试：`npm test`
- UI 模式测试：`npm run test:ui`
- 添加新测试：在 `tests/` 目录创建 `.test.ts` 文件

### 调试

1. 在 VSCode 中安装 "ES7+ React/Redux/React-Native snippets" 扩展
2. 在主进程中调试：Electron DevTools
3. 在渲染进程中调试：React Developer Tools

## 项目架构

### 目录结构说明

```
src/
├── main/                    # Electron 主进程
│   ├── index.ts            # 应用入口
│   ├── ipc/                # IPC 处理器
│   ├── services/           # 服务层
│   └── utils/              # 工具函数
│
├── renderer/               # React 渲染进程
│   ├── main.tsx           # React 应用入口
│   ├── App.tsx            # 根组件
│   ├── components/        # UI 组件
│   ├── stores/           # 状态管理
│   ├── utils/            # 工具函数
│   └── styles/           # 样式文件
│
├── preload/               # 预加载脚本
│   └── index.ts          # 安全 API 暴露
│
└── types/                # TypeScript 类型定义
    ├── electron.d.ts     # Electron 相关类型
    ├── app.d.ts          # 应用类型
    └── store.d.ts        # 状态管理类型
```

### IPC 通信模式

1. **主进程** (`src/main/ipc/`): 处理系统级操作
2. **预加载脚本** (`src/preload/`): 安全桥接
3. **渲染进程**: 调用 API

#### 添加新的 IPC 处理器

1. 在 `src/main/ipc/index.ts` 中添加处理器：

```typescript
ipcMain.handle('new-handler', async (_, ...args) => {
  try {
    // 处理逻辑
    const result = await doSomething();
    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error: {
        code: 'ERROR_CODE',
        message: error instanceof Error ? error.message : '错误'
      }
    };
  }
});
```

2. 在 `src/preload/index.ts` 中暴露 API：

```typescript
contextBridge.exposeInMainWorld('electronAPI', {
  newHandler: createIPCHandler('new-handler')
});
```

3. 在 `src/types/electron.d.ts` 中添加类型：

```typescript
declare global {
  interface Window {
    electronAPI: {
      newHandler: (args: any) => Promise<any>;
    };
  }
}
```

### 状态管理 (Zustand)

#### 创建新 Store

```typescript
// src/renderer/stores/newStore.ts
import { create } from 'zustand';

interface NewStoreState {
  data: any[];
  setData: (data: any[]) => void;
  addItem: (item: any) => void;
}

export const useNewStore = create<NewStoreState>((set) => ({
  data: [],
  setData: (data) => set({ data }),
  addItem: (item) => set((state) => ({ data: [...state.data, item] }))
}));
```

#### 在组件中使用

```typescript
import { useNewStore } from '@/stores/newStore';

function MyComponent() {
  const { data, setData, addItem } = useNewStore();

  // 使用状态和操作
}
```

### 组件开发规范

1. **函数式组件**：使用 React Hooks
2. **TypeScript**：为所有 props 添加类型
3. **样式**：使用 TailwindCSS 类名
4. **命名**：PascalCase for components, camelCase for functions

示例组件：

```typescript
import React from 'react';

interface MyComponentProps {
  title: string;
  onClick?: () => void;
}

export default function MyComponent({ title, onClick }: MyComponentProps) {
  return (
    <div className="p-4 bg-white rounded-lg shadow">
      <h2 className="text-xl font-semibold mb-2">{title}</h2>
      <button
        onClick={onClick}
        className="px-4 py-2 bg-primary-500 text-white rounded hover:bg-primary-600"
      >
        点击我
      </button>
    </div>
  );
}
```

## 常见问题

### Q: 如何添加新依赖？

A:
1. `npm install <package-name>`
2. 如果是开发依赖：`npm install -D <package-name>`
3. 更新相关类型定义（如果需要）

### Q: 如何配置 VSCode？

A: 推荐安装以下扩展：
- ES7+ React/Redux/React-Native snippets
- TypeScript Importer
- Tailwind CSS IntelliSense
- Prettier - Code formatter
- ESLint

### Q: 如何处理大文件？

A:
1. 使用懒加载
2. 分割代码
3. 使用 React.lazy 和 Suspense

### Q: 如何优化性能？

A:
1. 使用 React.memo 包装纯组件
2. 使用 useMemo 和 useCallback 缓存计算
3. 避免在渲染函数中创建对象
4. 使用虚拟滚动处理大列表

## 部署

### 构建生产版本

```bash
npm run build
npm run electron:build
```

### 打包说明

- 配置文件：`electron-builder.yml`
- 构建输出：`release/${version}/`
- 支持平台：Windows、macOS、Linux

## 贡献指南

1. Fork 项目
2. 创建特性分支：`git checkout -b feature/new-feature`
3. 提交更改：`git commit -am 'Add new feature'`
4. 推送到分支：`git push origin feature/new-feature`
5. 创建 Pull Request

### 提交规范

使用 Conventional Commits 格式：

- `feat:` 新功能
- `fix:` 修复
- `docs:` 文档
- `style:` 格式
- `refactor:` 重构
- `test:` 测试
- `chore:` 构建过程或辅助工具的变动

示例：
```
feat: 添加文件扫描功能
fix: 修复 IPC 错误处理
docs: 更新 API 文档
```

## 性能监控

### 监控指标

- 应用启动时间
- IPC 调用延迟
- 内存使用情况
- CPU 使用率

### 工具

- Electron 自带性能工具
- Chrome DevTools
- React Developer Tools

## 安全注意事项

1. 始终启用 `contextIsolation`
2. 禁用 `nodeIntegration`
3. 验证所有 IPC 输入
4. 使用 CSP 限制资源加载
5. 定期更新依赖

## 学习资源

- [Electron 官方文档](https://electronjs.org/docs)
- [React 官方文档](https://react.dev)
- [TypeScript 手册](https://www.typescriptlang.org/docs)
- [Vite 指南](https://vitejs.dev/guide)
- [Zustand 文档](https://github.com/pmndrs/zustand)
- [TailwindCSS 文档](https://tailwindcss.com/docs)
- [Vitest 文档](https://vitest.dev)
