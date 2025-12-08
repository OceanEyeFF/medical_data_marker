import { ipcMain } from 'electron';
import { registerFileSystemHandlers } from './filesystemHandlers.js';
import { registerDicomHandlers } from './dicomHandlers.js';
import { registerDialogHandlers } from './dialogHandlers.js';
import { registerAnnotationHandlers } from './annotationHandlers.js';
import { registerCaseAnnotationHandlers } from './caseAnnotationHandlers.js';

/**
 * 注册IPC处理器
 */
export function registerIPCHandlers(): void {
  console.log('注册IPC处理器...');

  // 注册文件系统处理器
  registerFileSystemHandlers();

  // 注册DICOM处理器
  registerDicomHandlers();

  // 注册对话框处理器
  registerDialogHandlers();

  // 注册图像级标注处理器
  registerAnnotationHandlers();

  // 注册病例级标注处理器
  registerCaseAnnotationHandlers();

  // Ping测试
  ipcMain.handle('ping', async () => {
    try {
      return { success: true, data: 'pong' };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : '未知错误' };
    }
  });

  // 获取版本信息
  ipcMain.handle('get-version', async () => {
    try {
      return { success: true, data: '1.0.0' };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : '未知错误' };
    }
  });

  console.log('IPC处理器注册完成');

  // 添加API就绪通知通道
  ipcMain.handle('get-api-status', async () => {
    try {
      return { success: true, data: { ready: true, timestamp: Date.now() } };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : '未知错误' };
    }
  });

  // 添加WADO URI文件读取通道
  ipcMain.handle('wado:read-file', async (event, filePath: string) => {
    try {
      // 获取文件内容
      const fs = await import('fs/promises');
      const buffer = await fs.readFile(filePath);
      return { success: true, data: buffer };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : '读取文件失败' };
    }
  });
}
