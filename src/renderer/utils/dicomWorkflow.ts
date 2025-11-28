/**
 * DICOM工作流程工具
 * 提供完整的DICOM工作流程：选择目录 → 扫描 → 加载DICOM → 排序
 */

import { useDicomStore } from '../stores/dicomStore';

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

      // 4. 更新状态
      setSequences(sequences);

      console.log(`成功加载 ${sequences.length} 个序列，共 ${dicomFiles.length} 个文件`);
    } catch (error: any) {
      setError(error.message);
      throw error;
    }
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

      // 更新状态
      setSequences(sequences);

      console.log(`成功加载 ${sequences.length} 个序列`);
    } catch (error: any) {
      setError(error.message);
      throw error;
    }
  }
}
