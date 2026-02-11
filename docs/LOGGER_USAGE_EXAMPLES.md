# 📝 日志系统使用示例

> **目标**：在现有代码中集成增强日志系统，提升调试效率

---

## 示例 1: DicomViewer 组件日志集成

### Before（原代码）

```typescript
// src/renderer/components/DicomViewer.tsx

async function ensureRendererInitialized(): Promise<void> {
  if (!rendererRef.current || rendererReadyRef.current) {
    return;
  }

  updateInitializing(true);

  try {
    await rendererRef.current.initialize();
    updateRendererReady(true);
  } catch (error) {
    handleError(error instanceof Error ? error : new Error('初始化失败'));
    throw error;
  } finally {
    updateInitializing(false);
  }
}
```

### After（集成日志）

```typescript
// src/renderer/components/DicomViewer.tsx
import { logger } from '../utils/logger';

async function ensureRendererInitialized(): Promise<void> {
  if (!rendererRef.current || rendererReadyRef.current) {
    logger.debug('DicomViewer', '跳过初始化', {
      reason: !rendererRef.current ? 'renderer_not_ready' : 'already_ready'
    });
    return;
  }

  // 开始性能追踪
  logger.performanceStart('dicom-renderer-init');
  logger.info('DicomViewer', '开始初始化渲染器');

  updateInitializing(true);

  try {
    await rendererRef.current.initialize();

    // 记录成功信息
    const duration = logger.performanceEnd(
      'DicomViewer',
      'dicom-renderer-init',
      { success: true }
    );

    logger.info('DicomViewer', '渲染器初始化成功', {
      duration: `${duration}ms`,
      webglVersion: '2.0'
    });

    updateRendererReady(true);
  } catch (error) {
    // 记录失败信息
    logger.performanceEnd('DicomViewer', 'dicom-renderer-init', {
      success: false
    });

    logger.error(
      'DicomViewer',
      '渲染器初始化失败',
      error instanceof Error ? error : new Error('初始化失败'),
      {
        errorType: error?.constructor?.name,
        rendererExists: !!rendererRef.current
      }
    );

    handleError(error instanceof Error ? error : new Error('初始化失败'));
    throw error;
  } finally {
    updateInitializing(false);
  }
}
```

### 输出日志示例

```json
[
  {
    "timestamp": "2026-02-03T14:30:00.123Z",
    "level": "info",
    "module": "DicomViewer",
    "message": "开始初始化渲染器"
  },
  {
    "timestamp": "2026-02-03T14:30:00.456Z",
    "level": "info",
    "module": "DicomViewer",
    "message": "Performance: dicom-renderer-init",
    "data": {
      "success": true
    },
    "performance": {
      "duration": 333,
      "memory": {
        "used": 45,
        "total": 128
      }
    }
  },
  {
    "timestamp": "2026-02-03T14:30:00.457Z",
    "level": "info",
    "module": "DicomViewer",
    "message": "渲染器初始化成功",
    "data": {
      "duration": "333ms",
      "webglVersion": "2.0"
    }
  }
]
```

---

## 示例 2: cornerstoneInit 初始化日志

### Before（原代码）

```typescript
// src/renderer/utils/cornerstoneInit.ts

export async function initializeCornerstone(level: MrInitLevel): Promise<void> {
  console.log('[CornerstoneInit] 开始初始化, level:', level);

  try {
    await init();
    await volumeLoader.registerVolumeLoader('cornerstoneStreamingImageVolume', cornerstoneStreamingImageVolumeLoader);

    console.log('[CornerstoneInit] 核心初始化完成');
  } catch (error) {
    console.error('[CornerstoneInit] 初始化失败:', error);
    throw error;
  }
}
```

### After（集成日志）

```typescript
// src/renderer/utils/cornerstoneInit.ts
import { logger } from './logger';

export async function initializeCornerstone(level: MrInitLevel): Promise<void> {
  logger.performanceStart('cornerstone-init');
  logger.info('CornerstoneInit', '开始初始化', {
    level,
    timestamp: Date.now()
  });

  try {
    // 初始化核心
    await init();
    logger.debug('CornerstoneInit', '核心初始化完成');

    // 注册 volume loader
    await volumeLoader.registerVolumeLoader(
      'cornerstoneStreamingImageVolume',
      cornerstoneStreamingImageVolumeLoader
    );
    logger.debug('CornerstoneInit', 'Volume loader 注册完成');

    // 记录性能
    const duration = logger.performanceEnd('CornerstoneInit', 'cornerstone-init', {
      level,
      success: true
    });

    logger.info('CornerstoneInit', '初始化完成', {
      level,
      duration: `${duration}ms`
    });
  } catch (error) {
    logger.performanceEnd('CornerstoneInit', 'cornerstone-init', {
      level,
      success: false
    });

    logger.error(
      'CornerstoneInit',
      '初始化失败',
      error instanceof Error ? error : new Error(String(error)),
      {
        level,
        errorPhase: 'core_init'
      }
    );

    throw error;
  }
}
```

---

## 示例 3: MrInitState 状态转换日志

### Before（原代码）

```typescript
// src/renderer/utils/mrInitState.ts

export function markMrInitSuccess(state: MrInitState): MrInitState {
  return {
    ...state,
    phase: 'succeeded',
    succeededAt: Date.now()
  };
}
```

### After（集成日志）

```typescript
// src/renderer/utils/mrInitState.ts
import { logger } from './logger';

export function markMrInitSuccess(state: MrInitState): MrInitState {
  const newState: MrInitState = {
    ...state,
    phase: 'succeeded',
    succeededAt: Date.now()
  };

  // 记录状态转换
  logger.info('MrInitState', '初始化成功', {
    previousPhase: state.phase,
    currentPhase: newState.phase,
    level: newState.level,
    attempt: newState.attempt,
    totalDuration: newState.succeededAt! - (state.startedAt || newState.succeededAt!)
  });

  return newState;
}

export function markMrInitTimeout(state: MrInitState): MrInitState {
  const nextLevel = getNextLevel(state.level);
  const newState: MrInitState = {
    ...state,
    level: nextLevel,
    phase: nextLevel === 'error' ? 'failed' : 'pending',
    failedAt: nextLevel === 'error' ? Date.now() : undefined
  };

  // 记录超时事件
  logger.warn('MrInitState', '初始化超时，尝试降级', {
    previousLevel: state.level,
    nextLevel,
    attempt: state.attempt,
    willRetry: nextLevel !== 'error'
  });

  return newState;
}
```

---

## 示例 4: IPC 通信日志

### Before（原代码）

```typescript
// src/preload/index.ts

function createIPCHandler(channel: string) {
  return async (...args: unknown[]) => {
    const response = await ipcRenderer.invoke(channel, ...args);
    if (!response.success) {
      throw new ElectronAPIError(response.error || 'Unknown error', 'IPC_ERROR');
    }
    return response.data;
  };
}
```

### After（集成日志）

```typescript
// src/preload/index.ts
import { logger } from '../renderer/utils/logger';

function createIPCHandler(channel: string) {
  return async (...args: unknown[]) => {
    const startTime = performance.now();

    logger.debug('IPC', `调用: ${channel}`, {
      args: args.length > 0 ? args : undefined
    });

    try {
      const response = await ipcRenderer.invoke(channel, ...args);
      const duration = performance.now() - startTime;

      if (!response.success) {
        logger.error('IPC', `失败: ${channel}`, new Error(response.error || 'Unknown error'), {
          duration: `${duration.toFixed(2)}ms`,
          errorCode: 'IPC_ERROR'
        });

        throw new ElectronAPIError(response.error || 'Unknown error', 'IPC_ERROR');
      }

      logger.debug('IPC', `成功: ${channel}`, {
        duration: `${duration.toFixed(2)}ms`,
        hasData: !!response.data
      });

      return response.data;
    } catch (error) {
      const duration = performance.now() - startTime;

      logger.error('IPC', `异常: ${channel}`, error instanceof Error ? error : new Error(String(error)), {
        duration: `${duration.toFixed(2)}ms`
      });

      throw error;
    }
  };
}
```

---

## 示例 5: 在控制台快速调试

### 查看最近的错误日志

```javascript
// 在浏览器控制台中
const errors = window.__logger.getLogs().filter(log => log.level === 'error');
console.table(errors);
```

### 导出日志用于分析

```javascript
// 导出今天的所有日志
window.__logger.downloadLogs(`debug-${Date.now()}.json`);

// 或通过 IPC 读取
const todayLog = await window.electronAPI.readTodayLog();
console.log(todayLog);
```

### 实时监控性能

```javascript
// 监控特定操作的性能
setInterval(() => {
  const perfLogs = window.__logger.getLogs()
    .filter(log => log.performance)
    .slice(-5);  // 最近 5 条性能日志

  console.table(perfLogs.map(log => ({
    module: log.module,
    message: log.message,
    duration: log.performance?.duration,
    memory: log.performance?.memory?.used
  })));
}, 5000);  // 每 5 秒输出一次
```

### 追踪特定模块的日志

```javascript
// 只查看 DicomViewer 模块的日志
const dicomLogs = window.__logger.getLogs().filter(log => log.module === 'DicomViewer');
console.log('DicomViewer 日志数量:', dicomLogs.length);
console.table(dicomLogs);
```

---

## 示例 6: 集成到测试中

```typescript
// tests/unit/DicomViewer.test.tsx
import { logger } from '@/utils/logger';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';

describe('DicomViewer', () => {
  beforeEach(() => {
    // 清空之前的日志
    logger.clearLogs();

    // 设置测试环境日志级别
    logger.setLevel('debug');
  });

  afterEach(() => {
    // 如果测试失败，导出日志
    if (this.currentTest?.state === 'failed') {
      const logs = logger.getLogs();
      console.log('测试失败，日志内容:');
      console.log(JSON.stringify(logs, null, 2));
    }
  });

  it('应该成功初始化', async () => {
    // 测试代码...

    // 验证日志
    const logs = logger.getLogs();
    const initLog = logs.find(log => log.message.includes('初始化成功'));

    expect(initLog).toBeDefined();
    expect(initLog?.level).toBe('info');
    expect(initLog?.module).toBe('DicomViewer');
  });

  it('应该记录性能数据', async () => {
    // 测试代码...

    // 验证性能日志
    const logs = logger.getLogs();
    const perfLog = logs.find(log => log.performance);

    expect(perfLog).toBeDefined();
    expect(perfLog?.performance?.duration).toBeGreaterThan(0);
  });
});
```

---

## 最佳实践

### 1. 日志级别选择

- **debug**: 详细的调试信息，仅开发时使用
- **info**: 正常流程关键节点（初始化、完成、状态转换）
- **warn**: 警告但不影响功能（降级模式、重试）
- **error**: 错误和异常

### 2. 结构化数据

```typescript
// ✅ 好的做法：结构化数据
logger.info('DicomViewer', '加载图像', {
  imagePath: '/path/to/image.dcm',
  imageSize: 1024 * 1024,
  format: 'JPEG2000'
});

// ❌ 不好的做法：拼接字符串
logger.info('DicomViewer', `加载图像: /path/to/image.dcm, 大小: ${size}`);
```

### 3. 性能追踪

```typescript
// ✅ 使用 performanceStart/End
logger.performanceStart('heavy-operation');
await heavyOperation();
logger.performanceEnd('DicomViewer', 'heavy-operation');

// ❌ 手动计时
const start = Date.now();
await heavyOperation();
logger.info('DicomViewer', '操作完成', { duration: Date.now() - start });
```

### 4. 错误日志

```typescript
// ✅ 传入 Error 对象和上下文
logger.error('DicomViewer', '加载失败', error, {
  imagePath,
  attempt: retryCount
});

// ❌ 仅记录错误消息
logger.error('DicomViewer', error.message);
```

---

## 调试工作流示例

### 场景：调试 MR 图像渲染失败

#### 步骤 1: 启用详细日志

```typescript
// 在应用入口（src/renderer/main.tsx）
import { logger } from './utils/logger';

logger.setLevel('debug');  // 开启详细日志
```

#### 步骤 2: 复现问题并查看日志

```javascript
// 在控制台查看日志
const logs = window.__logger.getLogs();

// 筛选错误日志
const errors = logs.filter(log => log.level === 'error');
console.table(errors);

// 查看初始化过程
const initLogs = logs.filter(log =>
  log.module === 'CornerstoneInit' || log.module === 'DicomViewer'
);
console.table(initLogs);
```

#### 步骤 3: 导出日志分析

```javascript
// 导出完整日志
window.__logger.downloadLogs('mr-render-debug.json');

// 或查看持久化日志
const logDir = await window.electronAPI.getLogDir();
console.log('日志目录:', logDir);
```

#### 步骤 4: 根据日志定位问题

```typescript
// 假设日志显示超时在 "lazy" 模式
// 在 cornerstoneInit.ts 中添加更多调试信息
logger.debug('CornerstoneInit', '开始加载解码器', {
  targetCodecs: ['openjpeg', 'charls', 'libjpegturbo'],
  timeout: getMrInitTimeoutMs('lazy')
});

// 在解码器加载后记录
logger.debug('CornerstoneInit', '解码器加载完成', {
  loadedCodecs,
  failedCodecs,
  duration
});
```

---

**提示**：集成日志系统后，记得定期查看和清理日志文件：

```bash
# 清理 7 天前的日志
npm run clean-logs

# 或通过 API
await window.electronAPI.cleanOldLogs(7);
```
