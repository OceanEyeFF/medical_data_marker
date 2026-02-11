/**
 * 增强日志系统
 *
 * 功能：
 * - 支持多级别日志（debug/info/warn/error）
 * - 结构化日志格式（JSON）
 * - 持久化到文件（通过 IPC）
 * - 性能追踪
 * - 调用栈捕获
 * - 分模块日志
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export type LogModule =
  | 'DicomViewer'
  | 'CornerstoneInit'
  | 'MrInitState'
  | 'IPC'
  | 'Store'
  | 'General';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  module: LogModule;
  message: string;
  data?: Record<string, unknown>;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
  performance?: {
    duration: number;
    memory?: {
      used: number;
      total: number;
    };
  };
  trace?: string;
}

class Logger {
  private logBuffer: LogEntry[] = [];
  private readonly maxBufferSize = 100;
  private performanceMarks: Map<string, number> = new Map();

  /**
   * 设置日志级别（低于此级别的日志不会输出）
   */
  private currentLevel: LogLevel = 'debug';
  private levelPriority: Record<LogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3
  };

  setLevel(level: LogLevel): void {
    this.currentLevel = level;
  }

  /**
   * 通用日志方法
   */
  private log(
    level: LogLevel,
    module: LogModule,
    message: string,
    data?: Record<string, unknown>,
    error?: Error
  ): void {
    // 级别过滤
    if (this.levelPriority[level] < this.levelPriority[this.currentLevel]) {
      return;
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      module,
      message,
      data,
      error: error
        ? {
            name: error.name,
            message: error.message,
            stack: error.stack
          }
        : undefined
    };

    // 捕获调用栈（仅在 debug 模式）
    if (level === 'debug' && typeof Error.captureStackTrace === 'function') {
      const stackObj: { stack?: string } = {};
      Error.captureStackTrace(stackObj);
      entry.trace = stackObj.stack?.split('\n').slice(2, 5).join('\n');
    }

    // 控制台输出（带颜色）
    this.consoleOutput(entry);

    // 加入缓冲区
    this.logBuffer.push(entry);
    if (this.logBuffer.length > this.maxBufferSize) {
      this.flushLogs();
    }
  }

  /**
   * 控制台输出（带样式）
   */
  private consoleOutput(entry: LogEntry): void {
    const styles: Record<LogLevel, string> = {
      debug: 'color: #6c757d',
      info: 'color: #0d6efd',
      warn: 'color: #ffc107; font-weight: bold',
      error: 'color: #dc3545; font-weight: bold'
    };

    const prefix = `[${entry.timestamp}] [${entry.module}]`;
    const style = styles[entry.level];

    console.groupCollapsed(`%c${prefix} ${entry.message}`, style);

    if (entry.data) {
      console.log('📊 Data:', entry.data);
    }

    if (entry.error) {
      console.error('❌ Error:', entry.error);
      if (entry.error.stack) {
        console.log('📚 Stack:', entry.error.stack);
      }
    }

    if (entry.performance) {
      console.log('⏱️ Performance:', entry.performance);
    }

    if (entry.trace) {
      console.log('🔍 Trace:', entry.trace);
    }

    console.groupEnd();
  }

  /**
   * 刷新日志到文件（通过 IPC）
   */
  async flushLogs(): Promise<void> {
    if (this.logBuffer.length === 0) return;

    const logs = [...this.logBuffer];
    this.logBuffer = [];

    try {
      // 如果存在 electronAPI，写入文件
      if (window.electronAPI?.writeLog) {
        await window.electronAPI.writeLog(JSON.stringify(logs, null, 2));
      }
    } catch (error) {
      console.error('[Logger] 刷新日志失败:', error);
    }
  }

  /**
   * 获取所有日志
   */
  getLogs(): LogEntry[] {
    return [...this.logBuffer];
  }

  /**
   * 清空日志
   */
  clearLogs(): void {
    this.logBuffer = [];
  }

  /**
   * Debug 级别日志
   */
  debug(module: LogModule, message: string, data?: Record<string, unknown>): void {
    this.log('debug', module, message, data);
  }

  /**
   * Info 级别日志
   */
  info(module: LogModule, message: string, data?: Record<string, unknown>): void {
    this.log('info', module, message, data);
  }

  /**
   * Warn 级别日志
   */
  warn(module: LogModule, message: string, data?: Record<string, unknown>): void {
    this.log('warn', module, message, data);
  }

  /**
   * Error 级别日志
   */
  error(module: LogModule, message: string, error?: Error, data?: Record<string, unknown>): void {
    this.log('error', module, message, data, error);
  }

  /**
   * 性能追踪开始
   */
  performanceStart(label: string): void {
    this.performanceMarks.set(label, performance.now());
  }

  /**
   * 性能追踪结束
   */
  performanceEnd(
    module: LogModule,
    label: string,
    data?: Record<string, unknown>
  ): number | null {
    const startTime = this.performanceMarks.get(label);
    if (!startTime) {
      console.warn(`[Logger] 性能标记 "${label}" 不存在`);
      return null;
    }

    const duration = performance.now() - startTime;
    this.performanceMarks.delete(label);

    // 记录性能日志
    const memory = (performance as unknown as { memory?: { usedJSHeapSize: number; totalJSHeapSize: number } }).memory;
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'info',
      module,
      message: `Performance: ${label}`,
      data,
      performance: {
        duration: Math.round(duration * 100) / 100,
        memory: memory
          ? {
              used: Math.round(memory.usedJSHeapSize / 1024 / 1024),
              total: Math.round(memory.totalJSHeapSize / 1024 / 1024)
            }
          : undefined
      }
    };

    this.consoleOutput(entry);
    this.logBuffer.push(entry);

    return duration;
  }

  /**
   * 下载日志到本地文件
   */
  downloadLogs(filename = 'app-logs.json'): void {
    const logs = this.getLogs();
    const blob = new Blob([JSON.stringify(logs, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}

// 导出单例
export const logger = new Logger();

// 全局错误捕获
window.addEventListener('error', (event) => {
  logger.error(
    'General',
    '全局错误捕获',
    new Error(event.message),
    {
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno
    }
  );
});

window.addEventListener('unhandledrejection', (event) => {
  logger.error(
    'General',
    '未处理的 Promise 拒绝',
    event.reason instanceof Error ? event.reason : new Error(String(event.reason))
  );
});

// 导出到 window 对象（方便在控制台调试）
if (typeof window !== 'undefined') {
  (window as unknown as { __logger?: Logger }).__logger = logger;
}
