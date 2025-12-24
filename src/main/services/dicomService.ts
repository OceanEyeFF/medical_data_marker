/**
 * DICOM处理服务
 * 提供DICOM文件解析、序列排序、空间位置计算等功能
 */

import dicomParser from 'dicom-parser';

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

/**
 * DICOM 格式类型枚举
 */
export enum DicomFormatType {
  /** 标准 DICOM P10 格式（有 DICM 前缀） */
  P10 = 'p10',
  /** 裸 DICOM 数据（无 DICM 前缀，需要指定传输语法） */
  RAW = 'raw',
  /** 无效的 DICOM 文件 */
  INVALID = 'invalid'
}

/**
 * DICOM 格式检测结果
 */
export interface DicomFormatResult {
  /** 格式类型 */
  formatType: DicomFormatType;
  /** 是否为有效的 DICOM 文件 */
  isValid: boolean;
  /** 文件大小（字节） */
  fileSize: number;
  /** 附加信息或警告消息 */
  message?: string;
}

export interface DicomData {
  filePath: string;
  metadata: DicomMetadata;
  /** 标记数据来源格式（用于调试和兼容处理） */
  formatType?: DicomFormatType;
}

export interface DicomSequence {
  seriesUID: string;
  seriesDescription: string;
  modality: string;
  images: DicomData[];
}

export class DicomService {
  /**
   * 验证DICOM文件是否有效
   * @param filePath 文件路径
   * @returns 是否为有效DICOM文件
   */
  /**
   * 检测 DICOM 文件格式类型
   * @param filePath 文件路径
   * @returns 格式检测结果
   */
  /**
   * 检测 DICOM 文件格式类型
   * @param filePath 文件路径
   * @returns 格式检测结果
   */
  async detectDicomFormat(filePath: string): Promise<DicomFormatResult> {
    const fs = await import('fs/promises');

    try {
      // 读取文件前256字节以获取更多上下文信息
      const buffer = await fs.readFile(filePath);

      // 检查文件大小（至少132字节）
      if (buffer.length < 132) {
        return {
          formatType: DicomFormatType.INVALID,
          isValid: false,
          fileSize: buffer.length,
          message: '文件太小，不是有效的DICOM文件'
        };
      }

      // 检查DICM标识符（位置128-132）
      const dicmHeader = buffer.subarray(128, 132).toString('ascii');
      if (dicmHeader === 'DICM') {
        // 尝试读取文件中的传输语法UID（如果可能）
        let transferSyntax = 'unknown';
        try {
          // 从位置 132 开始读取 TransferSyntaxUID (0002,0010)
          // 这是一个 UI VR，长度通常是 17-64 字节
          const metaBuffer = buffer.subarray(132, 132 + 64);
          // 查找 0002,0010 的位置
          const tsPosition = metaBuffer.indexOf(Buffer.from([0x00, 0x02, 0x00, 0x10]));
          if (tsPosition !== -1 && tsPosition + 8 < metaBuffer.length) {
            const tsLength = metaBuffer.readUInt16BE(tsPosition + 4);
            if (tsLength > 0 && tsPosition + 8 + tsLength <= metaBuffer.length) {
              transferSyntax = metaBuffer.toString('ascii', tsPosition + 8, tsPosition + 8 + tsLength).trim();
            }
          }
        } catch (e) {
          // 忽略读取错误
        }

        return {
          formatType: DicomFormatType.P10,
          isValid: true,
          fileSize: buffer.length,
          message: `标准DICOM P10格式 (TransferSyntax: ${transferSyntax})`
        };
      }

      // 没有 DICM 前缀，可能是裸 DICOM 数据
      // 尝试读取前几个字节检查是否是有效的 DICOM 元素开头
      const firstTag = buffer.subarray(0, 4);
      const groupNumber = firstTag.readUInt16BE(0);
      const elementNumber = firstTag.readUInt16BE(2);

      // 有效的 DICOM 元素 group 和 element 应该是偶数
      if (groupNumber % 2 === 0 && elementNumber % 2 === 0) {
        return {
          formatType: DicomFormatType.RAW,
          isValid: true,
          fileSize: buffer.length,
          message: '裸DICOM数据（无P10前缀），将使用Implicit VR Little Endian解析'
        };
      }

      return {
        formatType: DicomFormatType.INVALID,
        isValid: false,
        fileSize: buffer.length,
        message: '不是有效的DICOM文件格式'
      };
    } catch (error: any) {
      return {
        formatType: DicomFormatType.INVALID,
        isValid: false,
        fileSize: 0,
        message: `格式检测失败: ${error.message}`
      };
    }
  }

  /**
   * 验证DICOM文件是否有效（兼容旧接口）
   * @param filePath 文件路径
   * @returns 是否为有效DICOM文件
   * @deprecated 请使用 detectDicomFormat 方法获取更详细的信息
   */
  async isValidDicomFile(filePath: string): Promise<boolean> {
    const result = await this.detectDicomFormat(filePath);
    return result.isValid;
  }

  /**
   * 读取DICOM文件
   * @param filePath 文件路径
   * @returns DICOM数据
   */
  /**
   * 读取DICOM文件
   * @param filePath 文件路径
   * @returns DICOM数据
   */
  /**
   * 读取DICOM文件
   * @param filePath 文件路径
   * @returns DICOM数据
   */
  async readDicomFile(filePath: string): Promise<DicomData> {
    const fs = await import('fs/promises');

    try {
      // 1. 检测文件格式类型
      const formatResult = await this.detectDicomFormat(filePath);
      if (!formatResult.isValid) {
        throw new Error(`不是有效的DICOM文件: ${formatResult.message} (${filePath})`);
      }

      // 读取文件
      const buffer = await fs.readFile(filePath);

      // 2. 根据格式类型选择解析方式
      let dataSet: dicomParser.DataSet | undefined;
      let formatType: DicomFormatType | undefined;
      let isPartialParse = false; // 标记是否是部分解析

      if (formatResult.formatType === DicomFormatType.P10) {
        // 标准 P10 格式，直接解析
        // dicom-parser 会自动从文件头读取 TransferSyntaxUID
        try {
          dataSet = dicomParser.parseDicom(buffer);
          formatType = DicomFormatType.P10;
        } catch (parseError) {
          // 注意：dicom-parser 在解析失败时，错误对象中可能包含部分解析的 dataSet
          // 这种情况发生在 JPEG 压缩等封装格式中 - 元数据已解析，但像素数据解析失败
          const errorObj = parseError as any;

          // 检查是否有部分解析的 dataSet
          if (errorObj?.dataSet) {
            console.warn(`⚠️ dicom-parser 部分解析成功（像素数据解析失败）: ${filePath}`);
            dataSet = errorObj.dataSet;
            formatType = DicomFormatType.P10;
            isPartialParse = true; // 标记为部分解析
          } else {
            // 如果没有部分 dataSet，尝试多种传输语法
            console.warn(`P10格式解析失败，尝试裸DICOM解析: ${filePath}`, errorObj?.exception || '<无错误消息>');

            // 尝试多种传输语法
            const syntaxes = [
              '1.2.840.10008.1.2',    // Implicit VR Little Endian
              '1.2.840.10008.1.2.1',  // Explicit VR Little Endian
            ];

            for (const ts of syntaxes) {
              try {
                dataSet = dicomParser.parseDicom(buffer, {
                  TransferSyntaxUID: ts
                });
                console.warn(`使用传输语法 ${ts} 成功解析: ${filePath}`);
                formatType = DicomFormatType.RAW;
                break;
              } catch (e: any) {
                // 检查是否有部分解析的 dataSet
                if (e?.dataSet) {
                  console.warn(`使用传输语法 ${ts} 部分解析成功: ${filePath}`);
                  dataSet = e.dataSet;
                  formatType = DicomFormatType.RAW;
                  isPartialParse = true; // 标记为部分解析
                  break;
                }
                const eMsg = e instanceof Error ? e.message : String(e);
                console.warn(`传输语法 ${ts} 失败: ${eMsg || '<无错误消息>'}`);
              }
            }

            if (!dataSet) {
              // 不抛出错误，而是返回最小元数据，让 Cornerstone3D 尝试原生解析
              console.warn(`⚠️ dicom-parser 无法解析此文件，将由 Cornerstone3D 原生解析: ${filePath}`);
              return this.createMinimalDicomData(filePath, formatResult.formatType);
            }
          }
        }
      } else {
        // 裸 DICOM 数据，使用 Implicit VR Little Endian 传输语法
        // 注意：裸 DICOM 数据没有元信息头，解析时需要指定传输语法
        const syntaxes = [
          '1.2.840.10008.1.2',    // Implicit VR Little Endian (最常用)
          '1.2.840.10008.1.2.1',  // Explicit VR Little Endian
        ];

        for (const ts of syntaxes) {
          try {
            dataSet = dicomParser.parseDicom(buffer, {
              TransferSyntaxUID: ts
            });
            console.info(`使用传输语法 ${ts} 成功解析裸DICOM文件: ${filePath}`);
            formatType = DicomFormatType.RAW;
            break;
          } catch (e: any) {
            // 尝试下一个语法
          }
        }

        if (!dataSet) {
          // 不抛出错误，而是返回最小元数据，让 Cornerstone3D 尝试原生解析
          console.warn(`⚠️ 无法使用任何传输语法解析此文件，将由 Cornerstone3D 原生解析: ${filePath}`);
          return this.createMinimalDicomData(filePath, formatResult.formatType);
        }
      }

      // 3. 提取元数据（仅提取技术参数，不提取患者敏感信息）
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      let metadata: DicomMetadata;

      if (isPartialParse) {
        // 部分解析时使用专门的方法（可从字节提取缺失的 TransferSyntaxUID）
        metadata = this.extractMetadataFromPartialDataSet(dataSet!, buffer);
      } else {
        // 完全解析时直接提取
        metadata = {
          seriesInstanceUID: dataSet!.string('x0020000e') || '',
          seriesDescription: dataSet!.string('x0008103e') || '未命名序列',
          instanceNumber: parseInt(dataSet!.string('x00200013') || '0'),
          imagePosition: this.parseFloatArray(dataSet!.string('x00200032')),
          imageOrientation: this.parseFloatArray(dataSet!.string('x00200037')),
          modality: dataSet!.string('x00080060') || 'UNKNOWN',
          seriesNumber: parseInt(dataSet!.string('x00200011') || '0'),
          imageType: dataSet!.string('x00080008') || '',
          windowCenter: this.parseFloatArray(dataSet!.string('x00201050')),
          windowWidth: this.parseFloatArray(dataSet!.string('x00201051')),
          rescaleIntercept: parseFloat(dataSet!.string('x00281052') || '0'),
          rescaleSlope: parseFloat(dataSet!.string('x00281053') || '1')
        };
      }

      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      return {
        filePath,
        metadata,
        formatType: formatType!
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
   * 从字节缓冲区提取 TransferSyntaxUID
   * 用于 dicom-parser 部分解析失败时获取压缩格式信息
   * @param buffer 文件字节缓冲区
   * @returns TransferSyntaxUID 或 undefined
   */
  private extractTransferSyntaxUID(buffer: Buffer): string | undefined {
    try {
      // DICOM P10 元信息头从偏移 132 开始
      // 元信息头长度不固定，需要搜索更大的范围
      const metaStart = 132;
      // 扩大搜索范围到 512 字节，确保找到 TransferSyntaxUID
      const metaEnd = Math.min(metaStart + 512, buffer.length);

      // 使用正则表达式在元信息头区域搜索 Transfer Syntax UID
      // 格式: 1.2.840.10008.1.2.x 或 1.2.840.10008.1.2.4.x (压缩格式)
      const metaBuffer = buffer.slice(metaStart, metaEnd);
      const metaAscii = metaBuffer.toString('ascii');

      // 优先匹配 Transfer Syntax UID (1.2.840.10008.1.2.x 或 1.2.840.10008.1.2.4.x)
      const tsMatch = metaAscii.match(/1\.2\.840\.10008\.1\.2(?:\.[0-9]+)?/);
      if (tsMatch) {
        // 尝试找到完整的 UID（可能包含更多数字）
        const fullMatch = metaAscii.match(/1\.2\.840\.10008\.1\.2\.[0-9\.]+/);
        return fullMatch ? fullMatch[0] : tsMatch[0];
      }

      // 备选：匹配任何 DICOM UID
      const fallbackMatch = metaAscii.match(/1\.2\.840\.10008\.[0-9\.]+/);
      return fallbackMatch ? fallbackMatch[0] : undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * 从部分解析的 dataSet 中安全提取元数据
   * 处理 dicom-parser 部分失败的情况（如 JPEG 压缩文件）
   * @param dataSet 部分解析的 dataSet
   * @param buffer 原始文件缓冲区（用于提取缺失的元数据）
   * @returns 提取的元数据
   */
  private extractMetadataFromPartialDataSet(dataSet: any, buffer: Buffer): DicomMetadata {
    // 首先尝试从 dataSet 提取
    const seriesInstanceUID = dataSet.string('x0020000e') || '';
    const seriesDescription = dataSet.string('x0008103e') || '未命名序列';
    const modality = dataSet.string('x00080060') || 'UNKNOWN';

    // 尝试提取 TransferSyntaxUID（如果 dataSet 中没有，从字节中提取）
    let transferSyntaxUID = dataSet.string('x00020010');
    if (!transferSyntaxUID && buffer) {
      transferSyntaxUID = this.extractTransferSyntaxUID(buffer);
    }

    const metadata: DicomMetadata = {
      seriesInstanceUID,
      seriesDescription,
      instanceNumber: parseInt(dataSet.string('x00200013') || '0'),
      imagePosition: this.parseFloatArray(dataSet.string('x00200032')),
      imageOrientation: this.parseFloatArray(dataSet.string('x00200037')),
      modality,
      seriesNumber: parseInt(dataSet.string('x00200011') || '0'),
      imageType: dataSet.string('x00080008') || '',
      windowCenter: this.parseFloatArray(dataSet.string('x00201050')),
      windowWidth: this.parseFloatArray(dataSet.string('x00201051')),
      rescaleIntercept: parseFloat(dataSet.string('x00281052') || '0'),
      rescaleSlope: parseFloat(dataSet.string('x00281053') || '1')
    };

    // 如果 TransferSyntaxUID 表明是压缩格式，记录日志
    if (transferSyntaxUID && transferSyntaxUID.includes('1.2.840.10008.1.2.4')) {
      console.log(`[DicomService] 检测到压缩格式: ${transferSyntaxUID}`);
    }

    return metadata;
  }

  /**
   * 创建最小DICOM数据对象（用于无法用dicom-parser解析的文件）
   * 这些文件将由 Cornerstone3D 原生解析
   * @param filePath 文件路径
   * @param formatType 格式类型
   * @returns 最小化的 DicomData 对象
   */
  private createMinimalDicomData(filePath: string, formatType: DicomFormatType): DicomData {
    // 从文件路径提取基本信息作为描述
    const fileName = filePath.split(/[\\/]/).pop() || 'unknown.dcm';

    const metadata: DicomMetadata = {
      seriesInstanceUID: '', // 空UID，Cornerstone3D 会自己生成
      seriesDescription: fileName, // 用文件名作为描述
      instanceNumber: 0,
      imagePosition: [],
      imageOrientation: [],
      modality: 'UNKNOWN',
      seriesNumber: 0,
      imageType: '',
      windowCenter: [],
      windowWidth: [],
      rescaleIntercept: 0,
      rescaleSlope: 1
    };

    console.log(`[DicomService] 创建最小元数据: ${fileName}`);

    return {
      filePath,
      metadata,
      formatType
    };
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
  /**
   * 读取多个DICOM文件并排序
   * @param filePaths 文件路径数组
   * @returns 排序后的DICOM序列
   */
  async readAndSortDicomFiles(filePaths: string[]): Promise<DicomSequence[]> {
    // 并行读取DICOM文件（限制并发数）
    const BATCH_SIZE = 5;
    const results: DicomData[] = [];
    const invalidFiles: { path: string; reason: string }[] = [];

    for (let i = 0; i < filePaths.length; i += BATCH_SIZE) {
      const batch = filePaths.slice(i, i + BATCH_SIZE);
      const batchPromises = batch.map(async (filePath) => {
        try {
          // 1. 先检测文件格式
          const formatResult = await this.detectDicomFormat(filePath);
          if (!formatResult.isValid) {
            invalidFiles.push({
              path: filePath,
              reason: formatResult.message || '未知原因'
            });
            return null;
          }

          // 2. 如果格式有效，则解析文件
          return await this.readDicomFile(filePath);
        } catch (error: any) {
          console.warn(`文件读取失败: ${filePath}`, error);
          invalidFiles.push({
            path: filePath,
            reason: error.message
          });
          return null;
        }
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults.filter(r => r !== null) as DicomData[]);
    }

    // 报告无效文件
    if (invalidFiles.length > 0) {
      console.warn(`❌ 发现 ${invalidFiles.length} 个无效DICOM文件:`);
      invalidFiles.forEach(f => {
        console.warn(`  📄 ${f.path}`);
        console.warn(`     原因: ${f.reason}`);
      });
      console.warn(`如果这是误判，请检查文件格式是否被正确识别喵~`);
    }

    // 报告成功解析的文件格式统计
    const p10Count = results.filter(r => r.formatType === DicomFormatType.P10).length;
    const rawCount = results.filter(r => r.formatType === DicomFormatType.RAW).length;
    if (rawCount > 0) {
      console.info(`成功解析: ${p10Count} 个P10格式文件, ${rawCount} 个裸DICOM格式文件`);
    }

    // 如果没有有效文件，抛出错误
    if (results.length === 0) {
      throw new Error('没有找到任何有效的DICOM文件。请确保文件是有效的DICOM格式。');
    }

    return this.sortDicomFiles(results);
  }
}
