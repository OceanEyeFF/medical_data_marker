import { ipcMain } from 'electron';
import * as fs from 'fs/promises';
import * as path from 'path';
import { app } from 'electron';

/**
 * 日志处理器
 *
 * 功能：
 * - 写入日志到文件
 * - 读取历史日志
 * - 清理旧日志
 */

// 日志目录
const LOG_DIR = path.join(app.getPath('userData'), 'logs');

// 确保日志目录存在
async function ensureLogDir(): Promise<void> {
  try {
    await fs.mkdir(LOG_DIR, { recursive: true });
  } catch (error) {
    console.error('[LogHandlers] 创建日志目录失败:', error);
  }
}

/**
 * 生成日志文件名（按日期）
 */
function getLogFileName(): string {
  const date = new Date();
  const dateStr = date.toISOString().split('T')[0]; // YYYY-MM-DD
  return `app-${dateStr}.log`;
}

/**
 * 写入日志到文件
 */
export async function writeLog(content: string): Promise<void> {
  await ensureLogDir();

  const logFile = path.join(LOG_DIR, getLogFileName());

  try {
    // 追加模式写入
    await fs.appendFile(logFile, content + '\n', 'utf-8');
  } catch (error) {
    console.error('[LogHandlers] 写入日志失败:', error);
    throw error;
  }
}

/**
 * 读取今日日志
 */
export async function readTodayLog(): Promise<string> {
  const logFile = path.join(LOG_DIR, getLogFileName());

  try {
    const content = await fs.readFile(logFile, 'utf-8');
    return content;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return ''; // 文件不存在
    }
    console.error('[LogHandlers] 读取日志失败:', error);
    throw error;
  }
}

/**
 * 列出所有日志文件
 */
export async function listLogFiles(): Promise<string[]> {
  await ensureLogDir();

  try {
    const files = await fs.readdir(LOG_DIR);
    return files.filter((file) => file.endsWith('.log')).sort().reverse();
  } catch (error) {
    console.error('[LogHandlers] 列出日志文件失败:', error);
    return [];
  }
}

/**
 * 清理旧日志（保留最近 N 天）
 */
export async function cleanOldLogs(keepDays = 7): Promise<number> {
  await ensureLogDir();

  try {
    const files = await fs.readdir(LOG_DIR);
    const now = Date.now();
    const keepMs = keepDays * 24 * 60 * 60 * 1000;

    let deletedCount = 0;

    for (const file of files) {
      if (!file.endsWith('.log')) continue;

      const filePath = path.join(LOG_DIR, file);
      const stats = await fs.stat(filePath);
      const age = now - stats.mtimeMs;

      if (age > keepMs) {
        await fs.unlink(filePath);
        deletedCount++;
      }
    }

    return deletedCount;
  } catch (error) {
    console.error('[LogHandlers] 清理旧日志失败:', error);
    return 0;
  }
}

/**
 * 注册日志相关的 IPC 处理器
 */
export function registerLogHandlers(): void {
  // 写入日志
  ipcMain.handle('write-log', async (_, content: string) => {
    try {
      await writeLog(content);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '写入日志失败'
      };
    }
  });

  // 读取今日日志
  ipcMain.handle('read-today-log', async () => {
    try {
      const content = await readTodayLog();
      return { success: true, data: content };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '读取日志失败'
      };
    }
  });

  // 列出日志文件
  ipcMain.handle('list-log-files', async () => {
    try {
      const files = await listLogFiles();
      return { success: true, data: files };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '列出日志文件失败'
      };
    }
  });

  // 清理旧日志
  ipcMain.handle('clean-old-logs', async (_, keepDays = 7) => {
    try {
      const deletedCount = await cleanOldLogs(keepDays);
      return { success: true, data: deletedCount };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '清理日志失败'
      };
    }
  });

  // 获取日志目录路径
  ipcMain.handle('get-log-dir', async () => {
    return { success: true, data: LOG_DIR };
  });

  console.log('[LogHandlers] 日志处理器注册完成');
}
