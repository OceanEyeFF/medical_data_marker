/**
 * DICOM处理服务
 * 提供DICOM文件解析、序列排序、空间位置计算等功能
 */

import * as dicomParser from 'dicom-parser';

export interface DicomMetadata {
  seriesInstanceUID: string;
  seriesDescription: string;
  instanceNumber: number;
  imagePosition: number[];
  imageOrientation: number[];
  modality: string;
  seriesNumber: number;
  imageType: string;
  windowCenter: number[];
  windowWidth: number[];
  rescaleIntercept: number;
  rescaleSlope: number;
}

export interface DicomData {
  filePath: string;
  metadata: DicomMetadata;
}

export interface DicomSequence {
  seriesUID: string;
  seriesDescription: string;
  modality: string;
  images: DicomData[];
}

export class DicomService {
  /**
   * 读取DICOM文件
   * @param filePath 文件路径
   * @returns DICOM数据
   */
  async readDicomFile(filePath: string): Promise<DicomData> {
    const fs = await import('fs/promises');

    try {
      // 读取文件
      const buffer = await fs.readFile(filePath);

      // 解析DICOM文件
      const dataSet = dicomParser.parseDicom(buffer);

      // 提取元数据（仅提取技术参数，不提取患者敏感信息）
      const metadata: DicomMetadata = {
        seriesInstanceUID: dataSet.string('x0020000e') || '',
        seriesDescription: dataSet.string('x0008103e') || '未命名序列',
        instanceNumber: parseInt(dataSet.string('x00200013') || '0'),
        imagePosition: this.parseFloatArray(dataSet.string('x00200032')),
        imageOrientation: this.parseFloatArray(dataSet.string('x00200037')),
        modality: dataSet.string('x00080060') || 'UNKNOWN',
        seriesNumber: parseInt(dataSet.string('x00200011') || '0'),
        imageType: dataSet.string('x00080008') || '',
        windowCenter: this.parseFloatArray(dataSet.string('x00201050')),
        windowWidth: this.parseFloatArray(dataSet.string('x00201051')),
        rescaleIntercept: parseFloat(dataSet.string('x00281052') || '0'),
        rescaleSlope: parseFloat(dataSet.string('x00281053') || '1')
      };

      return {
        filePath,
        metadata
      };
    } catch (error: any) {
      throw new Error(`解析DICOM文件失败: ${error.message}`);
    }
  }

  /**
   * 解析浮点数数组字符串
   * @param str 字符串格式的数字数组
   * @returns 数字数组
   */
  private parseFloatArray(str: string | undefined): number[] {
    if (!str) return [];
    return str.split('\\').map(val => parseFloat(val.trim())).filter(val => !isNaN(val));
  }

  /**
   * 按关键字分组
   */
  private groupBy<T>(array: T[], keyFn: (item: T) => string): Record<string, T[]> {
    return array.reduce((result, item) => {
      const key = keyFn(item);
      if (!result[key]) {
        result[key] = [];
      }
      result[key].push(item);
      return result;
    }, {} as Record<string, T[]>);
  }

  /**
   * 计算图像空间位置
   * @param imageOrientation 图像方向余弦
   * @param imagePosition 图像位置
   * @returns 空间位置值
   */
  calculateImagePosition(
    imageOrientation: number[],
    imagePosition: number[]
  ): number {
    if (imageOrientation.length !== 6 || imagePosition.length !== 3) {
      return 0;
    }

    // 提取方向余弦
    const rowCosines = imageOrientation.slice(0, 3);
    const colCosines = imageOrientation.slice(3, 6);

    // 计算法向量(叉乘)
    const normal = [
      rowCosines[1] * colCosines[2] - rowCosines[2] * colCosines[1],
      rowCosines[2] * colCosines[0] - rowCosines[0] * colCosines[2],
      rowCosines[0] * colCosines[1] - rowCosines[1] * colCosines[0]
    ];

    // 计算位置投影(点积)
    return (
      normal[0] * imagePosition[0] +
      normal[1] * imagePosition[1] +
      normal[2] * imagePosition[2]
    );
  }

  /**
   * 排序DICOM文件
   * @param files DICOM数据数组
   * @returns 排序后的DICOM序列
   */
  sortDicomFiles(files: DicomData[]): DicomSequence[] {
    if (!files || files.length === 0) {
      return [];
    }

    // 1. 按SeriesInstanceUID分组
    const grouped = this.groupBy(files, f => f.metadata.seriesInstanceUID);

    // 2. 对每个序列排序
    const sequences: DicomSequence[] = Object.entries(grouped).map(
      ([seriesUID, images]) => {
        const sortedImages = images.sort((a, b) => {
          const posA = this.calculateImagePosition(
            a.metadata.imageOrientation,
            a.metadata.imagePosition
          );
          const posB = this.calculateImagePosition(
            b.metadata.imageOrientation,
            b.metadata.imagePosition
          );
          return posA - posB;
        });

        return {
          seriesUID,
          seriesDescription: images[0].metadata.seriesDescription || '未命名序列',
          modality: images[0].metadata.modality,
          images: sortedImages
        };
      }
    );

    // 3. 序列按序列号排序
    sequences.sort((a, b) => {
      const numA = a.images[0]?.metadata.seriesNumber || 0;
      const numB = b.images[0]?.metadata.seriesNumber || 0;
      return numA - numB;
    });

    return sequences;
  }

  /**
   * 读取多个DICOM文件并排序
   * @param filePaths 文件路径数组
   * @returns 排序后的DICOM序列
   */
  async readAndSortDicomFiles(filePaths: string[]): Promise<DicomSequence[]> {
    // 并行读取DICOM文件（限制并发数）
    const BATCH_SIZE = 5;
    const results: DicomData[] = [];

    for (let i = 0; i < filePaths.length; i += BATCH_SIZE) {
      const batch = filePaths.slice(i, i + BATCH_SIZE);
      const batchPromises = batch.map(async (filePath) => {
        try {
          return await this.readDicomFile(filePath);
        } catch (error) {
          console.warn(`文件读取失败: ${filePath}`, error);
          return null;
        }
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults.filter(r => r !== null) as DicomData[]);
    }

    return this.sortDicomFiles(results);
  }
}
