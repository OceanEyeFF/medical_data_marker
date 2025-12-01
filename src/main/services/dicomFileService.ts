/**
 * 本地DICOM文件读取服务
 * 负责读取本地DICOM文件为ArrayBuffer，验证文件格式，并为渲染进程提供数据
 */

import fs from 'fs/promises';
import path from 'path';

export interface ReadDicomFileResult {
  success: boolean;
  data?: ArrayBuffer;
  fileName?: string;
  fileSize?: number;
  error?: string;
}

export interface ReadDicomFilesResult {
  success: boolean;
  files: Array<{
    filePath: string;
    fileName: string;
    data: ArrayBuffer;
    fileSize: number;
  }>;
  error?: string;
}

export class DicomFileService {
  /**
   * 读取本地DICOM文件
   * @param filePath DICOM文件完整路径
   * @returns 文件数据和元信息
   */
  async readDicomFile(filePath: string): Promise<ReadDicomFileResult> {
    try {
      // 验证文件路径
      if (!filePath || typeof filePath !== 'string') {
        throw new Error('无效的文件路径');
      }

      // 检查文件是否存在
      await fs.access(filePath);

      // 读取文件
      const fileBuffer = await fs.readFile(filePath);
      const arrayBuffer = fileBuffer.buffer.slice(
        fileBuffer.byteOffset,
        fileBuffer.byteOffset + fileBuffer.byteLength
      );

      // 验证DICOM文件头 (检查DICM标识)
      const header = new Uint8Array(arrayBuffer, 128, 4);
      const dicmCheck = String.fromCharCode(...header);
      if (dicmCheck !== 'DICM') {
        throw new Error('不是有效的DICOM P10格式文件');
      }

      return {
        success: true,
        data: arrayBuffer,
        fileName: path.basename(filePath),
        fileSize: fileBuffer.byteLength,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '读取文件失败',
      };
    }
  }

  /**
   * 批量读取DICOM文件
   * @param filePaths 文件路径数组
   * @returns 批量读取结果
   */
  async readDicomFiles(filePaths: string[]): Promise<ReadDicomFilesResult> {
    try {
      const results = await Promise.all(
        filePaths.map(async (filePath) => {
          const result = await this.readDicomFile(filePath);
          if (!result.success || !result.data) {
            return null;
          }

          return {
            filePath,
            fileName: result.fileName || path.basename(filePath),
            data: result.data,
            fileSize: result.fileSize || 0,
          };
        })
      );

      // 过滤成功的文件
      const files = results.filter((f): f is NonNullable<typeof f> => f !== null);

      return {
        success: true,
        files,
      };
    } catch (error) {
      return {
        success: false,
        files: [],
        error: error instanceof Error ? error.message : '批量读取失败',
      };
    }
  }
}

// 导出单例实例
export const dicomFileService = new DicomFileService();
