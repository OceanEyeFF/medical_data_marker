/**
 * DICOM工作流程工具
 * 提供完整的DICOM工作流程：选择目录 → 扫描 → 加载DICOM → 排序
 */

import { useDicomStore } from '../stores/dicomStore';
import { dicomFileManager } from './dicomFileManager';

export class DicomWorkflow {
  /**
   * 完整的工作流程：选择目录 → 扫描 → 加载DICOM → 排序
   */
  static async loadDicomDirectory(workDir: string, modalityType: string, dirId: string): Promise<void> {
    const { setSequences, setError } = useDicomStore.getState();

    try {
      // 1. 构建目录路径
      const dirPath = `${workDir}/${modalityType}/${dirId}`;

      // 2. 获取所有DICOM文件
      const dicomFiles = await window.electronAPI.getDicomFiles(dirPath);

      if (dicomFiles.length === 0) {
        throw new Error('没有找到任何DICOM文件');
      }

      // 3. 读取并排序DICOM文件
      const sequences = await window.electronAPI.readAndSort(dicomFiles);

      // 4. 为每个DICOM文件注册到fileManager并生成imageId
      const sequencesWithImageIds = await this.registerFilesAndGenerateImageIds(sequences);

      // 5. 更新状态
      setSequences(sequencesWithImageIds);

      console.log(`成功加载 ${sequencesWithImageIds.length} 个序列，共 ${dicomFiles.length} 个文件`);
    } catch (error: any) {
      setError(error.message);
      throw error;
    }
  }

  /**
   * 为DICOM文件注册到fileManager并生成imageId
   * @param sequences 原始序列数据
   * @returns 包含imageId的序列数据
   */
  private static async registerFilesAndGenerateImageIds(sequences: any[]): Promise<any[]> {
    const resultSequences = [];

    for (const sequence of sequences) {
      const imagesWithImageIds = [];

      for (const image of sequence.images) {
        try {
          // 读取文件并注册到fileManager
          const fileResult = await window.electronAPI.readLocalDicomFile(image.filePath);
          if (fileResult.success && fileResult.data) {
            // 注册文件并获取imageId
            const imageId = dicomFileManager.registerFile(image.filePath, fileResult.data);
            imagesWithImageIds.push({
              ...image,
              imageId  // 添加imageId字段
            });
          } else {
            console.warn(`无法读取文件: ${image.filePath}`);
            imagesWithImageIds.push(image);
          }
        } catch (error) {
          console.warn(`注册文件失败: ${image.filePath}`, error);
          imagesWithImageIds.push(image);
        }
      }

      resultSequences.push({
        ...sequence,
        images: imagesWithImageIds
      });
    }

    return resultSequences;
  }

  /**
   * 加载单个序列
   */
  static async loadSequence(dirPath: string): Promise<void> {
    const { setSequences, setError } = useDicomStore.getState();

    try {
      // 获取DICOM文件
      const dicomFiles = await window.electronAPI.getDicomFiles(dirPath);

      if (dicomFiles.length === 0) {
        throw new Error('没有找到任何DICOM文件');
      }

      // 读取并排序
      const sequences = await window.electronAPI.readAndSort(dicomFiles);

      // 为每个DICOM文件注册到fileManager并生成imageId
      const sequencesWithImageIds = await this.registerFilesAndGenerateImageIds(sequences);

      // 更新状态
      setSequences(sequencesWithImageIds);

      console.log(`成功加载 ${sequencesWithImageIds.length} 个序列`);
    } catch (error: any) {
      setError(error.message);
      throw error;
    }
  }
}
