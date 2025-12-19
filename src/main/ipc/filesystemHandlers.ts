/**
 * 文件系统IPC处理器
 * 处理与文件系统相关的IPC通信
 */

import { ipcMain, IpcMainInvokeEvent } from 'electron';
import { FileSystemService } from '../services/fileSystemService.js';
import { DicomService } from '../services/dicomService.js';
import type { DeleteProgress } from '../../types/fileSystem.js';

export function registerFileSystemHandlers() {
  const fileSystemService = new FileSystemService();
  const dicomService = new DicomService();

  /**
   * 扫描目录
   */
  ipcMain.handle('filesystem:scanDirectory', async (_event, rootPath: string) => {
    try {
      const result = await fileSystemService.scanDirectory(rootPath);
      return { success: true, data: result };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  /**
   * 读取DICOM文件
   */
  ipcMain.handle('filesystem:readDicomFile', async (_event, filePath: string) => {
    try {
      const result = await dicomService.readDicomFile(filePath);
      return { success: true, data: result };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  /**
   * 获取目录中的DICOM文件
   */
  ipcMain.handle('filesystem:getDicomFiles', async (_event, dirPath: string) => {
    try {
      const result = await fileSystemService.getDicomFiles(dirPath);
      return { success: true, data: result };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  /**
   * 获取病例信息
   */
  ipcMain.handle('filesystem:getCaseInfo', async (_event, casePath: string) => {
    try {
      const result = await fileSystemService.getCaseInfo(casePath);
      return { success: true, data: result };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  /**
   * 删除病例目录
   * 支持实时进度回调
   */
  ipcMain.handle('filesystem:deleteDirectory', async (event: IpcMainInvokeEvent, casePath: string) => {
    try {
      // 进度回调函数：通过事件通道发送进度更新
      const onProgress = (progress: DeleteProgress) => {
        event.sender.send('filesystem:deleteProgress', progress);
      };

      const result = await fileSystemService.deleteDirectory(casePath, onProgress);
      return { success: true, data: result };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });
}
