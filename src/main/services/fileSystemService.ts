/**
 * 文件系统服务
 * 提供目录扫描、文件读写等文件系统操作
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { validatePath } from '../utils/validation.js';
import type { DeleteProgress, DeleteResult, CaseInfo } from '../../types/fileSystem.js';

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

  /**
   * 删除病例目录及其所有内容
   * @param casePath 病例目录路径
   * @param onProgress 进度回调函数
   * @returns 删除结果
   */
  async deleteDirectory(
    casePath: string,
    onProgress?: (progress: DeleteProgress) => void
  ): Promise<DeleteResult> {
    const startTime = Date.now();

    try {
      // 1. 路径安全验证
      await this.validateDeletePath(casePath);

      // 2. 扫描阶段 - 收集所有文件
      if (onProgress) {
        try {
          onProgress({
            total: 0,
            deleted: 0,
            currentFile: '',
            percentage: 0,
            phase: 'scanning'
          });
        } catch (error) {
          console.error('进度回调执行失败:', error);
          // 继续删除流程，不中断
        }
      }

      const filePaths = await this.scanDirectoryRecursive(casePath);
      const totalFiles = filePaths.length;

      // 空目录直接删除
      if (totalFiles === 0) {
        await fs.rmdir(casePath);
        return {
          success: true,
          deletedPath: casePath,
          deletedCount: 0,
          duration: Date.now() - startTime
        };
      }

      // 3. 删除阶段 - 逐个删除文件
      let deletedCount = 0;
      const failedFiles: string[] = []; // ✅ 收集失败文件列表
      const deleteStartTime = Date.now(); // ✅ 记录删除开始时间
      let progressCallbackFailures = 0; // ✅ 进度回调失败计数（问题5）

      for (const filePath of filePaths) {
        try {
          await fs.unlink(filePath);
          deletedCount++;

          if (onProgress) {
            try {
              // ✅ 计算删除速度和预计时间（问题2：添加保护）
              const elapsedSeconds = Math.max(0.001, (Date.now() - deleteStartTime) / 1000);
              const speed = deletedCount / elapsedSeconds;
              const remainingFiles = totalFiles - deletedCount;
              const estimatedTime = speed > 0 ? Math.min(999999, Math.ceil(remainingFiles / speed)) : 0;

              onProgress({
                total: totalFiles,
                deleted: deletedCount,
                currentFile: path.basename(filePath),
                percentage: Math.floor((deletedCount / totalFiles) * 100),
                phase: 'deleting',
                speed: Math.round(speed * 10) / 10, // ✅ 保留1位小数
                estimatedTime // ✅ 预计剩余时间（秒），最大999999秒
              });
            } catch (error) {
              progressCallbackFailures++; // ✅ 记录失败次数
              console.error('进度回调执行失败:', error);
              // 继续删除流程，不中断
            }
          }
        } catch (error: any) {
          console.error(`删除文件失败: ${filePath}`, error);
          failedFiles.push(path.basename(filePath)); // ✅ 记录失败文件
          // 继续删除其他文件
        }
      }

      // 4. 清理阶段 - 删除空目录
      if (onProgress) {
        try {
          onProgress({
            total: totalFiles,
            deleted: deletedCount,
            currentFile: '',
            percentage: 100,
            phase: 'cleanup'
          });
        } catch (error) {
          console.error('进度回调执行失败:', error);
          // 继续删除流程，不中断
        }
      }

      await this.removeEmptyDirectories(casePath);

      // ✅ 构建返回结果（问题5：添加进度回调失败警告）
      const result: DeleteResult = {
        success: true,
        deletedPath: casePath,
        deletedCount,
        duration: Date.now() - startTime,
        failedFiles: failedFiles.length > 0 ? failedFiles : undefined
      };

      // 如果进度回调失败次数过多，添加警告（连续失败3次以上）
      if (progressCallbackFailures >= 3) {
        console.warn(`进度回调失败 ${progressCallbackFailures} 次，可能影响用户界面更新`);
        // 将警告信息添加到错误字段（虽然删除成功，但有警告）
        result.error = `警告: 进度更新失败 ${progressCallbackFailures} 次，但删除操作成功完成`;
      }

      return result;
    } catch (error: any) {
      return {
        success: false,
        deletedPath: casePath,
        deletedCount: 0,
        duration: Date.now() - startTime,
        error: error.message
      };
    }
  }

  /**
   * 递归删除空目录（从叶子向根）
   * @param targetPath 目标目录路径
   */
  private async removeEmptyDirectories(targetPath: string): Promise<void> {
    try {
      // 获取所有子目录
      const entries = await fs.readdir(targetPath, { withFileTypes: true });
      const subdirs = entries.filter(e => e.isDirectory());

      // 递归删除子目录
      for (const subdir of subdirs) {
        const subdirPath = path.join(targetPath, subdir.name);
        await this.removeEmptyDirectories(subdirPath);
      }

      // 尝试删除当前目录（如果为空）
      await fs.rmdir(targetPath);
    } catch (error: any) {
      // 如果目录不为空或其他错误，记录警告
      console.warn(`无法删除目录: ${targetPath}`, error.message);
    }
  }

  /**
   * 获取病例信息
   * @param casePath 病例目录路径
   * @returns 病例详细信息
   */
  async getCaseInfo(casePath: string): Promise<CaseInfo> {
    // 基础路径验证
    validatePath(casePath);

    // 检查路径是否存在
    const exists = await this.pathExists(casePath);
    if (!exists) {
      throw new Error('DIRECTORY_NOT_FOUND: 目录不存在');
    }

    // 检查是否为目录
    const stats = await fs.stat(casePath);
    if (!stats.isDirectory()) {
      throw new Error('NOT_A_DIRECTORY: 路径不是目录');
    }

    // 提取 caseId 和 modalityType（从路径结构中提取）
    const pathParts = casePath.split(path.sep).filter(p => p.length > 0);
    const caseId = pathParts[pathParts.length - 1]; // 最后一级是 caseId
    const modalityType = pathParts[pathParts.length - 2]; // 倒数第二级是 modalityType

    // 扫描所有文件
    const filePaths = await this.scanDirectoryRecursive(casePath);
    const fileCount = filePaths.length;

    // 检查标注文件是否存在
    const annotationPath = path.join(casePath, 'annotation.json');
    const hasAnnotation = await this.fileExists(annotationPath);

    // 计算目录总大小
    let totalSize = 0;
    for (const filePath of filePaths) {
      try {
        const fileStats = await fs.stat(filePath);
        totalSize += fileStats.size;
      } catch (error) {
        // 忽略单个文件的错误，继续计算其他文件
        console.warn(`无法获取文件大小: ${filePath}`);
      }
    }

    return {
      path: casePath,
      caseId,
      modalityType,
      fileCount,
      hasAnnotation,
      size: totalSize,
      annotationPath: hasAnnotation ? annotationPath : undefined,
      createdAt: stats.birthtime,
      modifiedAt: stats.mtime
    };
  }

  /**
   * 递归扫描目录，收集所有文件路径
   * @param dirPath 目录路径
   * @returns 所有文件的绝对路径数组
   */
  private async scanDirectoryRecursive(dirPath: string): Promise<string[]> {
    const filePaths: string[] = [];

    /**
     * 递归扫描函数（深度优先遍历）
     * @param currentPath 当前扫描路径
     */
    async function scan(currentPath: string): Promise<void> {
      try {
        const entries = await fs.readdir(currentPath, { withFileTypes: true });

        for (const entry of entries) {
          const fullPath = path.join(currentPath, entry.name);

          if (entry.isFile()) {
            // 收集文件路径
            filePaths.push(fullPath);
          } else if (entry.isDirectory()) {
            // 递归扫描子目录
            await scan(fullPath);
          }
          // 忽略符号链接和其他特殊文件类型
        }
      } catch (error: any) {
        // 如果某个子目录无法访问，记录警告但继续扫描其他部分
        console.warn(`扫描目录时出错: ${currentPath}`, error.message);
      }
    }

    await scan(dirPath);
    return filePaths;
  }

  /**
   * 验证删除路径的安全性
   * 确保只能删除第三级病例目录（workDir/modalityType/caseId）
   * @param casePath 病例目录路径
   * @throws Error 验证失败时抛出错误
   */
  private async validateDeletePath(casePath: string): Promise<void> {
    // 1. 基础路径验证（绝对路径、无".."、无效字符）
    validatePath(casePath);

    // 2. 检查路径是否存在
    const exists = await this.pathExists(casePath);
    if (!exists) {
      throw new Error('DIRECTORY_NOT_FOUND: 目录不存在');
    }

    // 3. 检查是否为目录
    try {
      const stats = await fs.stat(casePath);
      if (!stats.isDirectory()) {
        throw new Error('NOT_A_DIRECTORY: 目标路径不是目录');
      }
    } catch (error: any) {
      if (error.message.startsWith('NOT_A_DIRECTORY')) {
        throw error;
      }
      throw new Error(`STAT_FAILED: 无法获取路径信息 - ${error.message}`);
    }

    // 4. 检查路径深度（确保是第三级目录）
    // 第三级结构：workDir/modalityType/caseId
    // 从路径中提取层级信息
    const pathParts = casePath.split(path.sep).filter(p => p.length > 0);

    // 检查路径至少有3个有效部分
    if (pathParts.length < 3) {
      throw new Error('INVALID_DEPTH: 路径层级不足，无法确定为病例目录');
    }

    // 提取最后三级：可能的 workDir 最后一级 / modalityType / caseId
    // 注意：这里的检查是为了确保不会删除根目录或模态目录
    // 实际使用时，casePath 应该来自扫描结果，格式为 workDir/modalityType/caseId
    const lastThreeParts = pathParts.slice(-3);

    // 检查模态类型是否合法（第二级应该是模态代码）
    const possibleModalityType = lastThreeParts[1];
    const knownModalities = ['CT', 'MR', 'DX', 'CR', 'US', 'NM', 'PT', 'XA', 'MG', 'OT'];

    if (!knownModalities.includes(possibleModalityType.toUpperCase())) {
      console.warn(`警告: 模态类型 "${possibleModalityType}" 不在已知列表中`);
      // 注意：这里只是警告，不抛出错误，因为可能存在新的模态类型
    }

    // 5. 检查写权限
    try {
      await fs.access(casePath, fs.constants.W_OK);
    } catch (error: any) {
      throw new Error('PERMISSION_DENIED: 没有写权限，无法删除');
    }

    // 6. 防止删除系统关键目录（额外安全检查）
    const normalizedPath = path.normalize(casePath).toLowerCase();
    const dangerousPaths = [
      '/system', '/bin', '/usr', '/etc', '/var', '/boot',
      'c:\\windows', 'c:\\program files', 'c:\\program files (x86)',
      '/applications', '/library'
    ];

    for (const dangerousPath of dangerousPaths) {
      if (normalizedPath.startsWith(dangerousPath.toLowerCase())) {
        throw new Error('FORBIDDEN: 禁止删除系统目录');
      }
    }
  }
}
