/**
 * 文件系统IPC处理器
 * 处理与文件系统相关的IPC通信
 */

import { ipcMain } from 'electron';
import { FileSystemService, ModalityDirectory } from '../services/fileSystemService.js';
import { DicomService } from '../services/dicomService.js';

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
}
