/**
 * 对话框IPC处理器
 * 处理目录选择、文件选择等对话框操作
 */

import { dialog } from 'electron';
import { ipcMain } from 'electron';

/**
 * 注册对话框相关的IPC处理器
 */
export function registerDialogHandlers(): void {
  console.log('注册对话框处理器...');

  /**
   * 选择目录对话框
   */
  ipcMain.handle('dialog:selectDirectory', async () => {
    try {
      const result = await dialog.showOpenDialog({
        properties: ['openDirectory', 'createDirectory'],
        title: '选择工作目录',
        buttonLabel: '选择',
        message: '请选择包含DICOM文件的工作目录'
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { success: true, data: null };
      }

      return {
        success: true,
        data: result.filePaths[0]
      };
    } catch (error: any) {
      console.error('选择目录失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  });

  /**
   * 获取当前工作目录
   */
  ipcMain.handle('workdir:getCurrent', async () => {
    try {
      // TODO: 从配置存储中获取
      const currentDir = null; // 临时实现
      return {
        success: true,
        data: currentDir
      };
    } catch (error: any) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '获取失败'
      };
    }
  });

  /**
   * 设置工作目录
   */
  ipcMain.handle('workdir:set', async (event, path: string) => {
    try {
      // 路径验证
      if (!path || typeof path !== 'string') {
        throw new Error('无效的目录路径');
      }

      // TODO: 保存至配置文件
      // 建议：userDataPath/workdir.config.json

      return {
        success: true,
        data: path
      };
    } catch (error: any) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '设置失败'
      };
    }
  });

  /**
   * 选择DICOM文件对话框
   */
  ipcMain.handle('dialog:selectDicomFile', async () => {
    try {
      const result = await dialog.showOpenDialog({
        properties: ['openFile'],
        title: '选择DICOM文件',
        buttonLabel: '选择',
        message: '请选择一个DICOM文件',
        filters: [
          { name: 'DICOM文件', extensions: ['dcm', 'dicom'] },
          { name: '所有文件', extensions: ['*'] }
        ]
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { success: true, data: null };
      }

      return {
        success: true,
        data: {
          filePath: result.filePaths[0],
          fileName: result.filePaths[0].split(/[\\/]/).pop() || ''
        }
      };
    } catch (error: any) {
      console.error('选择DICOM文件失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  });

  console.log('对话框处理器注册完成');
}
