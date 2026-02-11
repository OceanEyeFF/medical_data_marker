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
    console.log('[DicomWorkflow] 🔄 [loadDicomDirectory] 开始调用', {
      workDir,
      modalityType,
      dirId,
      timestamp: new Date().toISOString()
    });

    const { setSequences, setError, startLoading, finishLoading, shouldAbort } = useDicomStore.getState();

    // 构建目录路径
    const dirPath = `${workDir}/${modalityType}/${dirId}`;

    // ✅ 标记开始加载
    startLoading(dirPath);

    try {
      console.log('[DicomWorkflow] 🔍 [loadDicomDirectory] 构建路径', {
        dirPath,
        timestamp: new Date().toISOString()
      });

      // ✅ 检查是否应该终止（问题7：静默处理，不显示错误）
      if (shouldAbort(dirPath)) {
        console.log('[DicomWorkflow] ⛔ 用户已终止读取:', dirPath);
        return; // 静默返回，不抛出错误
      }

      // 2. 获取所有DICOM文件
      const dicomFiles = await window.electronAPI.getDicomFiles(dirPath);
      console.log('[DicomWorkflow] 📁 [loadDicomDirectory] 获取文件列表', {
        count: dicomFiles.length,
        timestamp: new Date().toISOString()
      });

      if (dicomFiles.length === 0) {
        throw new Error('没有找到任何DICOM文件');
      }

      // ✅ 再次检查是否应该终止（问题7：静默处理）
      if (shouldAbort(dirPath)) {
        console.log('[DicomWorkflow] ⛔ 用户已终止读取:', dirPath);
        return; // 静默返回
      }

      // 2.5 DICOM 转码（解决 Philips MR 等私有标签导致的解析崩溃）
      let filesToRead = dicomFiles;
      try {
        const transcodeResult = await window.electronAPI.transcodeDicomFiles(dicomFiles);
        filesToRead = transcodeResult.transcodedPaths;
        if (transcodeResult.stats.transcoded > 0) {
          console.log('[DicomWorkflow] 🔄 [loadDicomDirectory] 转码完成', {
            transcoded: transcodeResult.stats.transcoded,
            skipped: transcodeResult.stats.skipped,
            failed: transcodeResult.stats.failed,
            elapsed: transcodeResult.stats.elapsed,
            timestamp: new Date().toISOString()
          });
        }
      } catch (transcodeErr: any) {
        console.warn('[DicomWorkflow] ⚠️ 转码服务不可用，使用原始文件:', transcodeErr.message);
        // 转码失败时降级使用原始文件路径
      }

      // 3. 读取并排序DICOM文件（使用转码后的文件路径）
      const sequences = await window.electronAPI.readAndSort(filesToRead);
      console.log('[DicomWorkflow] 📊 [loadDicomDirectory] 排序完成', {
        sequenceCount: sequences.length,
        timestamp: new Date().toISOString()
      });

      // ✅ 再次检查是否应该终止（问题7：静默处理）
      if (shouldAbort(dirPath)) {
        console.log('[DicomWorkflow] ⛔ 用户已终止读取:', dirPath);
        return; // 静默返回
      }

      // 4. 为每个DICOM文件注册到fileManager并生成imageId（支持终止）
      const sequencesWithImageIds = await this.registerFilesAndGenerateImageIds(sequences, dirPath);
      console.log('[DicomWorkflow] 🏷️ [loadDicomDirectory] 注册文件完成', {
        sequenceCount: sequencesWithImageIds.length,
        timestamp: new Date().toISOString()
      });

      // 5. 更新状态
      console.log('[DicomWorkflow] 🔄 [loadDicomDirectory] 即将调用setSequences', {
        count: sequencesWithImageIds.length,
        timestamp: new Date().toISOString()
      });
      setSequences(sequencesWithImageIds);
      console.log('[DicomWorkflow] ✅ [loadDicomDirectory] setSequences已调用', {
        timestamp: new Date().toISOString()
      });

      console.log(`[DicomWorkflow] ✅ 成功加载 ${sequencesWithImageIds.length} 个序列，共 ${dicomFiles.length} 个文件`);

      // ✅ 标记完成加载
      finishLoading();
    } catch (error: any) {
      console.error('[DicomWorkflow] ❌ [loadDicomDirectory] 失败', {
        error: error.message,
        timestamp: new Date().toISOString()
      });

      // ✅ 标记完成加载（即使失败也要清理状态）
      finishLoading();

      setError(error.message);
      throw error;
    }
  }

  /**
   * 为DICOM文件注册到fileManager并生成imageId
   * @param sequences 原始序列数据
   * @param dirPath 目录路径（用于终止检查）
   * @returns 包含imageId的序列数据
   */
  private static async registerFilesAndGenerateImageIds(sequences: any[], dirPath: string): Promise<any[]> {
    const { shouldAbort } = useDicomStore.getState();
    const resultSequences = [];

    for (const sequence of sequences) {
      const imagesWithImageIds = [];

      for (const image of sequence.images) {
        // ✅ 每处理10个文件检查一次是否应该终止（问题7：静默处理）
        if (imagesWithImageIds.length % 10 === 0 && shouldAbort(dirPath)) {
          console.log('[DicomWorkflow] ⛔ 用户已终止读取（注册文件时）:', dirPath);
          return []; // 返回空数组，静默终止
        }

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
    const { setSequences, setError, startLoading, finishLoading, shouldAbort } = useDicomStore.getState();

    // ✅ 标记开始加载
    startLoading(dirPath);

    try {
      // ✅ 检查是否应该终止（问题7：静默处理）
      if (shouldAbort(dirPath)) {
        console.log('[DicomWorkflow] ⛔ 用户已终止读取:', dirPath);
        return; // 静默返回
      }

      // 获取DICOM文件
      const dicomFiles = await window.electronAPI.getDicomFiles(dirPath);

      if (dicomFiles.length === 0) {
        throw new Error('没有找到任何DICOM文件');
      }

      // ✅ 再次检查是否应该终止（问题7：静默处理）
      if (shouldAbort(dirPath)) {
        console.log('[DicomWorkflow] ⛔ 用户已终止读取:', dirPath);
        return; // 静默返回
      }

      // DICOM 转码（解决私有标签导致的解析崩溃）
      let filesToRead = dicomFiles;
      try {
        const transcodeResult = await window.electronAPI.transcodeDicomFiles(dicomFiles);
        filesToRead = transcodeResult.transcodedPaths;
      } catch (transcodeErr: any) {
        console.warn('[DicomWorkflow] ⚠️ 转码服务不可用，使用原始文件:', transcodeErr.message);
      }

      // 读取并排序（使用转码后的文件路径）
      const sequences = await window.electronAPI.readAndSort(filesToRead);

      // ✅ 再次检查是否应该终止（问题7：静默处理）
      if (shouldAbort(dirPath)) {
        console.log('[DicomWorkflow] ⛔ 用户已终止读取:', dirPath);
        return; // 静默返回
      }

      // 为每个DICOM文件注册到fileManager并生成imageId（支持终止）
      const sequencesWithImageIds = await this.registerFilesAndGenerateImageIds(sequences, dirPath);

      // 更新状态
      setSequences(sequencesWithImageIds);

      console.log(`成功加载 ${sequencesWithImageIds.length} 个序列`);

      // ✅ 标记完成加载
      finishLoading();
    } catch (error: any) {
      // ✅ 标记完成加载（即使失败也要清理状态）
      finishLoading();

      setError(error.message);
      throw error;
    }
  }
}
