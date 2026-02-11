# 🔍 医疗数据标记工具 - 完整调试指南

> **文档版本**: v1.0.0
> **最后更新**: 2026-02-03
> **适用场景**: 开发调试、Bug 定位、性能分析

---

## 📋 目录

1. [VSCode 断点调试](#1-vscode-断点调试最强大)
2. [增强日志系统](#2-增强日志系统持久化--分级)
3. [Chrome DevTools 深度调试](#3-chrome-devtools-深度调试)
4. [性能分析与监控](#4-性能分析与监控)
5. [测试调试](#5-测试调试)
6. [常见问题排查](#6-常见问题排查)

---

## 1. VSCode 断点调试（最强大）⭐⭐⭐⭐⭐

### 1.1 配置说明

项目已配置 `.vscode/launch.json`，包含以下调试配置：

| 配置名称 | 用途 | 快捷键 |
|---------|------|--------|
| 🚀 Electron: Main + Renderer | 全栈调试（主进程+渲染进程） | F5 |
| 🔧 Electron: Main Process | 仅调试主进程 | - |
| 🎨 Chrome: Renderer Process | 仅调试渲染进程（需先启动主进程） | - |
| ✅ Test: Vitest | 调试单元测试 | - |
| ✅ Test: Vitest Current File | 调试当前测试文件 | - |
| 🎭 Playwright: Debug | 调试 E2E 测试 | - |

### 1.2 使用步骤

#### ① 主进程调试

```bash
# 1. 在 VSCode 中打开代码文件
# 2. 在需要调试的行左侧点击设置断点（红点）
# 3. 按 F5 或点击"运行和调试" → "🔧 Electron: Main Process"
# 4. 程序会在断点处暂停，可以：
#    - 查看变量值
#    - 单步执行（F10）
#    - 进入函数（F11）
#    - 继续执行（F5）
```

**示例**：调试病例标注服务

```typescript
// src/main/services/caseAnnotationService.ts

async createCaseAnnotation(casePath: string, request: any): Promise<any> {
  console.log('[CaseAnnotationService] 创建标注:', casePath);

  // 👈 在此行设置断点
  const validation = this.validateCasePath(casePath);

  if (!validation.valid) {
    // 👈 在此行设置断点
    throw new Error(validation.error);
  }

  // ... 后续代码
}
```

#### ② 渲染进程调试

```bash
# 方法1: 使用 VSCode 调试
# 1. 启动主进程（端口 9223）
# 2. 选择"🎨 Chrome: Renderer Process"配置
# 3. 按 F5 连接到渲染进程

# 方法2: 使用 Chrome DevTools（推荐）
# 1. 启动应用：npm run dev
# 2. 在应用窗口按 Ctrl+Shift+I 打开 DevTools
# 3. 在 Sources 面板设置断点
```

**示例**：调试 DICOM 查看器

```typescript
// src/renderer/components/DicomViewer.tsx

async function ensureRendererInitialized(): Promise<void> {
  if (!rendererRef.current || rendererReadyRef.current) {
    return;
  }

  updateInitializing(true);

  try {
    // 👈 在此行设置断点
    await rendererRef.current.initialize();
    updateRendererReady(true);
  } catch (error) {
    // 👈 在此行设置断点
    handleError(error instanceof Error ? error : new Error('初始化失败'));
    throw error;
  } finally {
    updateInitializing(false);
  }
}
```

#### ③ 全栈联调

```bash
# 同时调试主进程和渲染进程
# 1. 选择"🔥 Full Stack Debug"复合配置
# 2. 按 F5 启动
# 3. 两个调试会话同时运行，可以分别查看变量和调用栈
```

### 1.3 高级技巧

#### 条件断点

```typescript
// 右键点击断点 → 编辑断点 → 添加条件
// 示例：只在特定病例时暂停
casePath.includes('MR/Case_001')

// 示例：只在重试次数 > 3 时暂停
state.attempt > 3
```

#### 日志断点（Logpoint）

```typescript
// 右键点击断点 → 编辑断点 → 选择"日志消息"
// 不会暂停程序，只输出日志
// 示例：
{casePath} - 当前状态: {state.phase}
```

#### 监视表达式

```typescript
// 在"监视"面板添加表达式，实时查看值
state.level
state.attempt
rendererReadyRef.current
```

---

## 2. 增强日志系统（持久化 + 分级）⭐⭐⭐⭐⭐

### 2.1 日志系统功能

项目已集成增强日志系统 `src/renderer/utils/logger.ts`：

- ✅ **多级别日志**：debug / info / warn / error
- ✅ **结构化格式**：JSON 格式，易于解析
- ✅ **持久化存储**：自动写入文件，不怕刷新
- ✅ **性能追踪**：支持计时和内存监控
- ✅ **分模块管理**：按模块分类日志
- ✅ **调用栈捕获**：debug 模式下自动捕获
- ✅ **全局错误捕获**：自动记录未处理的错误

### 2.2 基础使用

```typescript
import { logger } from '@/utils/logger';

// Debug 日志（开发时使用）
logger.debug('DicomViewer', '开始初始化', {
  imageIds: imageIds.length,
  viewportType: 'stack'
});

// Info 日志（正常流程）
logger.info('DicomViewer', '初始化成功', {
  duration: 1234,
  level: 'full'
});

// Warn 日志（警告但不影响功能）
logger.warn('CornerstoneInit', '解码器加载失败，使用降级模式', {
  failedCodecs: ['openjpeg', 'charls']
});

// Error 日志（错误）
logger.error('DicomViewer', '渲染失败', error, {
  imagePath: '/path/to/image.dcm',
  errorCode: 'RENDER_FAILED'
});
```

### 2.3 性能追踪

```typescript
import { logger } from '@/utils/logger';

async function loadDicomImage(imagePath: string) {
  // 开始计时
  logger.performanceStart('loadDicomImage');

  try {
    // 执行操作
    await someOperation();

    // 结束计时并记录
    logger.performanceEnd('DicomViewer', 'loadDicomImage', {
      imagePath,
      success: true
    });
  } catch (error) {
    logger.performanceEnd('DicomViewer', 'loadDicomImage', {
      imagePath,
      success: false
    });
    throw error;
  }
}
```

**输出示例**：

```json
{
  "timestamp": "2026-02-03T14:30:00.123Z",
  "level": "info",
  "module": "DicomViewer",
  "message": "Performance: loadDicomImage",
  "data": {
    "imagePath": "/path/to/image.dcm",
    "success": true
  },
  "performance": {
    "duration": 234.56,
    "memory": {
      "used": 45,
      "total": 128
    }
  }
}
```

### 2.4 查看日志

#### 方法1: 控制台查看（实时）

```javascript
// 在浏览器控制台
window.__logger.getLogs()  // 查看所有日志
window.__logger.downloadLogs('my-debug.json')  // 下载日志文件
```

#### 方法2: 文件查看（持久化）

```bash
# 日志文件位置（自动按日期分割）
# Windows: C:\Users\<用户名>\AppData\Roaming\medical-data-marker\logs\
# macOS: ~/Library/Application Support/medical-data-marker/logs/
# Linux: ~/.config/medical-data-marker/logs/

# 查看今日日志
cat ~/.config/medical-data-marker/logs/app-2026-02-03.log

# 实时监控日志
tail -f ~/.config/medical-data-marker/logs/app-2026-02-03.log
```

#### 方法3: 程序内查看

```typescript
// 在渲染进程中
const logDir = await window.electronAPI.getLogDir();
console.log('日志目录:', logDir);

const todayLog = await window.electronAPI.readTodayLog();
console.log('今日日志:', todayLog);

const logFiles = await window.electronAPI.listLogFiles();
console.log('所有日志文件:', logFiles);
```

### 2.5 日志级别配置

```typescript
import { logger } from '@/utils/logger';

// 生产环境：只显示 warn 和 error
logger.setLevel('warn');

// 开发环境：显示所有日志
logger.setLevel('debug');

// 测试环境：只显示 info 及以上
logger.setLevel('info');
```

---

## 3. Chrome DevTools 深度调试

### 3.1 打开 DevTools

```bash
# 方法1: 应用内快捷键
Ctrl+Shift+I (Windows/Linux)
Cmd+Option+I (macOS)

# 方法2: 代码中打开
import { webContents } from 'electron';
webContents.getFocusedWebContents()?.openDevTools();

# 方法3: 远程调试
npm run dev
# 在 Chrome 浏览器打开：chrome://inspect
# 点击"Configure..." → 添加 localhost:9223
# 点击"inspect"连接到应用
```

### 3.2 核心面板

#### Console（控制台）

```javascript
// 查看全局对象
window.__logger  // 日志系统
window.electronAPI  // Electron API
window.__cornerstoneInitPromise  // Cornerstone 初始化状态

// 调试技巧
console.table(data)  // 表格格式显示数据
console.time('label')  // 开始计时
console.timeEnd('label')  // 结束计时
console.trace()  // 显示调用栈
```

#### Sources（源代码）

- 设置断点、条件断点、日志断点
- 单步调试（F10/F11）
- 监视变量
- 调用栈分析

#### Network（网络）

- 监控 IPC 通信（通过 console.log 输出）
- 监控 WADO 文件加载

#### Performance（性能）

```bash
# 录制性能分析
1. 点击"Record"按钮
2. 执行需要分析的操作（如加载 DICOM 图像）
3. 点击"Stop"
4. 分析火焰图、调用树、内存分配
```

#### Memory（内存）

```bash
# 内存快照对比（查找内存泄漏）
1. 拍摄初始快照
2. 执行操作（如加载多张图像）
3. 拍摄第二次快照
4. 选择"Comparison"视图
5. 查看增长的对象
```

### 3.3 WebGL 调试

```javascript
// 在 Console 中执行
const canvas = document.querySelector('canvas');
const gl = canvas.getContext('webgl2');

// 查看 WebGL 上下文信息
console.log('WebGL Vendor:', gl.getParameter(gl.VENDOR));
console.log('WebGL Renderer:', gl.getParameter(gl.RENDERER));
console.log('Max Texture Size:', gl.getParameter(gl.MAX_TEXTURE_SIZE));

// 查看 WebGL 资源
console.log('Active Textures:', gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS));
```

---

## 4. 性能分析与监控

### 4.1 Performance API

```typescript
// 标记性能点
performance.mark('dicom-load-start');

// 执行操作
await loadDicomImage();

performance.mark('dicom-load-end');

// 测量耗时
performance.measure('dicom-load', 'dicom-load-start', 'dicom-load-end');

// 获取所有测量结果
const measures = performance.getEntriesByType('measure');
console.log(measures);
```

### 4.2 内存监控

```typescript
// 查看内存使用（仅 Chrome）
if (performance.memory) {
  console.log({
    usedJSHeapSize: (performance.memory.usedJSHeapSize / 1024 / 1024).toFixed(2) + ' MB',
    totalJSHeapSize: (performance.memory.totalJSHeapSize / 1024 / 1024).toFixed(2) + ' MB',
    jsHeapSizeLimit: (performance.memory.jsHeapSizeLimit / 1024 / 1024).toFixed(2) + ' MB'
  });
}
```

### 4.3 渲染帧率监控

```typescript
let frameCount = 0;
let lastTime = performance.now();

function monitorFPS() {
  frameCount++;

  const currentTime = performance.now();
  if (currentTime >= lastTime + 1000) {
    const fps = Math.round((frameCount * 1000) / (currentTime - lastTime));
    console.log('FPS:', fps);

    frameCount = 0;
    lastTime = currentTime;
  }

  requestAnimationFrame(monitorFPS);
}

monitorFPS();
```

---

## 5. 测试调试

### 5.1 Vitest 单元测试调试

```bash
# 方法1: VSCode 调试
# 1. 打开测试文件（如 tests/unit/DicomViewer.test.tsx）
# 2. 设置断点
# 3. 选择"✅ Test: Vitest Current File"
# 4. 按 F5 启动调试

# 方法2: 命令行调试
npm run test -- --run tests/unit/DicomViewer.test.tsx

# 方法3: UI 模式调试
npm run test:ui
# 在浏览器中打开 http://localhost:51204/__vitest__/
```

### 5.2 Playwright E2E 测试调试

```bash
# 调试模式（会打开浏览器并暂停）
npx playwright test --debug

# 带 UI 模式调试
npx playwright test --ui

# 仅运行失败的测试
npx playwright test --last-failed

# 查看测试报告
npx playwright show-report
```

---

## 6. 常见问题排查

### 6.1 MR 图像渲染失败

**现象**：MR 图像无法显示，控制台报错

**排查步骤**：

1. **查看初始化状态**
   ```typescript
   // 在 Console 中
   window.__cornerstoneInitPromise
   ```

2. **查看日志**
   ```bash
   # 搜索关键词
   grep "CornerstoneInit" ~/.config/medical-data-marker/logs/app-*.log
   grep "DicomViewerInit" ~/.config/medical-data-marker/logs/app-*.log
   ```

3. **检查降级模式**
   ```typescript
   // 在 DicomViewer 组件中添加断点
   const degradeNotice = getDegradeNotice(initState.level);
   console.log('当前降级级别:', initState.level);
   ```

4. **查看 WebGL 状态**
   ```javascript
   const canvas = document.querySelector('canvas');
   const gl = canvas?.getContext('webgl2');
   console.log('WebGL 可用:', !!gl);
   ```

### 6.2 IPC 通信失败

**现象**：渲染进程调用主进程 API 失败

**排查步骤**：

1. **检查 API 是否可用**
   ```javascript
   console.log('electronAPI 可用:', !!window.electronAPI);
   console.log('可用方法:', Object.keys(window.electronAPI));
   ```

2. **添加 IPC 日志**
   ```typescript
   // 在 preload/index.ts 中
   function createIPCHandler(channel: string) {
     return async (...args: unknown[]) => {
       console.log(`[IPC] 调用: ${channel}`, args);

       const response = await ipcRenderer.invoke(channel, ...args);

       console.log(`[IPC] 响应: ${channel}`, response);

       if (!response.success) {
         throw new ElectronAPIError(response.error || 'Unknown error', 'IPC_ERROR');
       }
       return response.data;
     };
   }
   ```

3. **检查主进程处理器**
   ```typescript
   // 在 main/ipc/index.ts 中添加日志
   console.log('[IPC] 注册的所有处理器:', ipcMain.eventNames());
   ```

### 6.3 内存泄漏

**现象**：应用运行一段时间后变慢

**排查步骤**：

1. **使用 Memory Profiler**
   - Chrome DevTools → Memory → Take Snapshot
   - 执行操作（如加载多张图像）
   - Take Snapshot → Comparison
   - 查看增长的对象

2. **检查事件监听器**
   ```typescript
   // 确保在组件卸载时清理
   useEffect(() => {
     const handler = () => { /*...*/ };
     window.addEventListener('resize', handler);

     return () => {
       window.removeEventListener('resize', handler);
     };
   }, []);
   ```

3. **检查定时器**
   ```typescript
   // 确保清理定时器
   useEffect(() => {
     const timer = setInterval(() => { /*...*/ }, 1000);

     return () => {
       clearInterval(timer);
     };
   }, []);
   ```

---

## 📚 参考资源

- [Electron 调试指南](https://www.electronjs.org/docs/latest/tutorial/debugging)
- [Chrome DevTools 文档](https://developer.chrome.com/docs/devtools/)
- [VSCode 调试文档](https://code.visualstudio.com/docs/editor/debugging)
- [Vitest 文档](https://vitest.dev/)
- [Playwright 文档](https://playwright.dev/)

---

**最后更新**: 2026-02-03
**维护者**: 医疗数据标记工具开发团队
