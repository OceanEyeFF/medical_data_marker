/**
 * 文件系统服务
 * 提供目录扫描、文件读写等文件系统操作
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { validatePath } from '../utils/validation.js';

export interface ModalityDirectory {
  modalityType: string;
  modalityPath: string;
  modalityName: string;
  dirIds: string[];
  totalDirs: number;
}

export class FileSystemService {
  /**
   * 获取模态类型的显示名称
   */
  private getModalityDisplayName(modalityType: string): string {
    const modalityNames: Record<string, string> = {
      'CT': '计算机断层扫描 (CT)',
      'MR': '磁共振成像 (MR)',
      'DX': '数字化X光 (DX)',
      'CR': '计算机X光 (CR)',
      'US': '超声波 (US)',
      'NM': '核医学 (NM)',
      'PT': '正电子发射断层扫描 (PT)',
      'XA': '血管造影 (XA)',
      'MG': '乳房X光 (MG)',
      'OT': '其他模态 (OT)'
    };

    return modalityNames[modalityType.toUpperCase()] || `未知模态 (${modalityType})`;
  }

  /**
   * 扫描目录结构
   * @param rootPath 根路径
   * @returns 模态目录列表
   */
  async scanDirectory(rootPath: string): Promise<ModalityDirectory[]> {
    // 验证路径安全性
    validatePath(rootPath);

    try {
      // 检查路径是否存在
      await fs.access(rootPath, fs.constants.F_OK);
    } catch (error: any) {
      throw new Error(`目录不存在或无法访问: ${rootPath}`);
    }

    // 读取模态目录
    const entries = await fs.readdir(rootPath, { withFileTypes: true });
    const modalityDirs: ModalityDirectory[] = entries
      .filter(entry => entry.isDirectory())
      .map(entry => ({
        modalityType: entry.name,
        modalityPath: path.join(rootPath, entry.name),
        modalityName: this.getModalityDisplayName(entry.name),
        dirIds: [],
        totalDirs: 0
      }));

    // 并行扫描dir_id
    const scanPromises = modalityDirs.map(async (modality) => {
      try {
        const dirIds = await fs.readdir(modality.modalityPath, { withFileTypes: true });
        modality.dirIds = dirIds
          .filter(d => d.isDirectory())
          .map(d => d.name);
        modality.totalDirs = modality.dirIds.length;
        return modality;
      } catch (error: any) {
        console.warn(`扫描目录失败: ${modality.modalityPath}`, error);
        return { ...modality, dirIds: [], totalDirs: 0 };
      }
    });

    return await Promise.all(scanPromises);
  }

  /**
   * 读取文件内容
   * @param filePath 文件路径
   * @returns 文件内容
   */
  async readFile(filePath: string): Promise<Buffer> {
    validatePath(filePath);

    try {
      return await fs.readFile(filePath);
    } catch (error: any) {
      throw new Error(`读取文件失败: ${error.message}`);
    }
  }

  /**
   * 检查文件是否存在
   * @param filePath 文件路径
   * @returns 是否存在
   */
  async fileExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath, fs.constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 检查路径是否存在（文件或目录）
   * @param targetPath 目标路径
   * @returns 是否存在
   */
  async pathExists(targetPath: string): Promise<boolean> {
    try {
      await fs.access(targetPath, fs.constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 获取目录中的所有DICOM文件
   * @param dirPath 目录路径
   * @returns DICOM文件路径列表
   */
  async getDicomFiles(dirPath: string): Promise<string[]> {
    validatePath(dirPath);

    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      const dicomFiles: string[] = [];

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);

        if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (ext === '.dcm' || ext === '.dicom') {
            dicomFiles.push(fullPath);
          }
        }
      }

      return dicomFiles;
    } catch (error: any) {
      throw new Error(`获取DICOM文件失败: ${error.message}`);
    }
  }
}
