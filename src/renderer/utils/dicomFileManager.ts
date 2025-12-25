/**
 * DICOM文件管理器
 * 负责管理本地文件的Blob注册和访问
 */

import * as cornerstoneWADOImageLoader from '@cornerstonejs/dicom-image-loader';

interface FileCacheEntry {
  blob: Blob;
  index: number;
  fileName: string;
}

export class DicomFileManager {
  private static instance: DicomFileManager;
  private fileCache = new Map<string, FileCacheEntry>();

  private constructor() {}

  public static getInstance(): DicomFileManager {
    if (!DicomFileManager.instance) {
      DicomFileManager.instance = new DicomFileManager();
    }
    return DicomFileManager.instance;
  }

  /**
   * 注册本地DICOM文件到wadouri的fileManager
   * @param filePath 文件路径
   * @param fileData 文件数据 (ArrayBuffer)
   * @returns 注册的imageId
   */
  public registerFile(filePath: string, fileData: ArrayBuffer): string {
    try {
      console.log('[DicomFileManager] 🔄 开始注册文件', {
        filePath,
        dataSize: fileData?.byteLength,
        fileName: filePath.split(/[\\/]/).pop()
      });

      // 创建Blob对象
      const blob = new Blob([fileData], { type: 'application/dicom' });
      console.log('[DicomFileManager] ✅ Blob创建成功', {
        blobSize: blob.size,
        blobType: blob.type
      });

      // 注册到wadouri的fileManager，直接返回"dicomfile:{index}"格式的imageId
      const imageId = cornerstoneWADOImageLoader.wadouri.fileManager.add(blob);
      console.log('[DicomFileManager] ✅ fileManager.add 完成', { imageId });

      // 从imageId中提取索引并缓存文件信息
      const match = imageId.match(/^dicomfile:(\d+)$/);
      if (!match) {
        throw new Error(`无效的imageId格式: ${imageId}`);
      }
      const fileIndex = parseInt(match[1], 10);

      this.fileCache.set(filePath, {
        blob,
        index: fileIndex,
        fileName: filePath.split(/[\\/]/).pop() || 'unknown.dcm',
      });

      console.log('[DicomFileManager] ✅ 文件已注册:', {
        filePath,
        fileName: this.fileCache.get(filePath)?.fileName,
        fileIndex,
        imageId,
      });

      return imageId;
    } catch (error) {
      console.error('[DicomFileManager] ❌ 注册文件失败:', error);
      throw new Error(`注册文件失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 清理所有缓存文件
   */
  public clearCache(): void {
    try {
      // 清理wadouri的fileManager
      cornerstoneWADOImageLoader.wadouri.fileManager.purge();

      // 清理本地缓存
      this.fileCache.clear();

      console.log('[DicomFileManager] 文件缓存已清理');
    } catch (error) {
      console.error('[DicomFileManager] 清理缓存失败:', error);
    }
  }

  /**
   * 获取已注册文件的信息
   * @param filePath 文件路径
   * @returns 文件信息
   */
  public getFileInfo(filePath: string) {
    return this.fileCache.get(filePath);
  }

  /**
   * 获取所有已注册的文件路径
   * @returns 文件路径列表
   */
  public getRegisteredFiles(): string[] {
    return Array.from(this.fileCache.keys());
  }

  /**
   * 取消注册单个文件
   * @param filePath 文件路径
   */
  public unregisterFile(filePath: string): void {
    const entry = this.fileCache.get(filePath);
    if (entry) {
      // Note: wadouri.fileManager可能没有remove方法，我们用purge清理所有
      // 或者可以记录需要清理的索引，待未来优化
      this.fileCache.delete(filePath);
      console.log('[DicomFileManager] 文件已取消注册:', filePath);
    }
  }
}

// 导出单例实例
export const dicomFileManager = DicomFileManager.getInstance();
