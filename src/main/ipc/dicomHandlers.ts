/**
 * DICOM处理IPC处理器
 * 处理与DICOM处理相关的IPC通信
 */

import { ipcMain } from 'electron';
import { DicomService, DicomData, DicomSequence } from '../services/dicomService.js';

export function registerDicomHandlers() {
  const dicomService = new DicomService();

  /**
   * 排序DICOM文件
   */
  ipcMain.handle('dicom:sortDicomFiles', async (_event, files: DicomData[]) => {
    try {
      const result = dicomService.sortDicomFiles(files);
      return { success: true, data: result };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  /**
   * 计算图像空间位置
   */
  ipcMain.handle('dicom:calculateImagePosition', async (_event, imageOrientation: number[], imagePosition: number[]) => {
    try {
      const result = dicomService.calculateImagePosition(imageOrientation, imagePosition);
      return { success: true, data: result };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });

  /**
   * 读取并排序DICOM文件
   */
  ipcMain.handle('dicom:readAndSort', async (_event, filePaths: string[]) => {
    try {
      const result = await dicomService.readAndSortDicomFiles(filePaths);
      return { success: true, data: result };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  });
}
