/**
 * JSON格式兼容性服务
 * 自动检测、转换并兼容非标准JSON标注文件
 */

import fs from 'fs/promises';
import path from 'path';
import { PatientCaseAnnotation } from '../../types/textAnnotation.js';

// =============================================================================
// 类型定义
// =============================================================================

/**
 * JSON格式检测结果
 */
export interface DetectionResult {
  /** 格式类型 */
  format: 'standard' | 'minimal' | 'invalid';

  /** 缺失字段列表 */
  missingFields: string[];

  /** 额外字段列表（非标准字段） */
  extraFields?: string[];

  /** 检测置信度 (0-1) */
  confidence: number;

  /** 检测时间 */
  detectedAt: Date;
}

/**
 * 转换后的字段信息
 */
export interface ConvertedFieldInfo {
  /** 字段名 */
  fieldName: string;

  /** 原值 */
  originalValue?: any;

  /** 转换后的值 */
  convertedValue: any;

  /** 是否为默认值 */
  isDefault: boolean;
}

/**
 * 转换结果
 */
export interface ConversionResult {
  /** 是否成功 */
  success: boolean;

  /** 转换后的标准格式数据 */
  converted: PatientCaseAnnotation;

  /** 警告信息 */
  warnings: string[];

  /** 转换的字段信息 */
  convertedFields: ConvertedFieldInfo[];

  /** 转换时间 */
  timestamp: Date;
}

/**
 * 批量转换选项
 */
export interface BatchConvertOptions {
  /** 是否启用自动转换 */
  enableAutoConvert?: boolean;

  /** 是否创建备份 */
  createBackup?: boolean;

  /** 转换前回调 */
  onBeforeConvert?: (casePath: string, detection: DetectionResult) => Promise<void> | void;

  /** 转换后回调 */
  onAfterConvert?: (casePath: string, result: ConversionResult) => Promise<void> | void;

  /** 转换失败回调 */
  onError?: (casePath: string, error: Error) => Promise<void> | void;
}

/**
 * 批量转换结果
 */
export interface BatchConvertResult {
  /** 总文件数 */
  totalFiles: number;

  /** 成功数量 */
  successful: number;

  /** 失败数量 */
  failed: number;

  /** 转换详情 */
  conversionDetails: Array<{
    casePath: string;
    result: ConversionResult;
    error?: string;
  }>;
}

/**
 * 转换错误类型
 */
export class ConversionError extends Error {
  constructor(
    message: string,
    public casePath: string,
    public originalData: any,
    public errorCode: string
  ) {
    super(message);
    this.name = 'ConversionError';
  }
}

// =============================================================================
// 核心服务类
// =============================================================================

/**
 * JSON格式兼容性服务
 * 负责检测、转换和管理JSON标注文件的兼容性
 */
export class JsonCompatibilityService {
  /** 标准字段列表 */
  private readonly standardFields = [
    'id',
    'path',
    'findings',
    'diagnosis',
    'extra_info',
    'high_value_images',
    'content',
    'createdAt',
    'updatedAt',
    'annotatedBy'
  ];

  /** 必填字段列表 */
  private readonly requiredFields = ['findings', 'diagnosis'];

  /**
   * 检测JSON格式类型
   * @param data JSON数据
   * @returns 检测结果
   */
  detectJsonFormat(data: any): DetectionResult {
    // 检查是否为有效对象
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return {
        format: 'invalid',
        missingFields: [...this.standardFields],
        confidence: 0,
        detectedAt: new Date()
      };
    }

    // 检查必填字段
    const hasRequired = this.requiredFields.every(field => field in data);

    // 检查是否包含所有标准字段
    const hasAllStandard = this.standardFields.every(field => field in data);

    // 识别额外字段
    const extraFields = Object.keys(data).filter(
      key => !this.standardFields.includes(key)
    );

    // 识别缺失字段
    const missingFields = this.standardFields.filter(field => !(field in data));

    // 计算置信度
    let confidence = 0;
    if (hasAllStandard) {
      confidence = 1;
    } else if (hasRequired) {
      confidence = Math.max(0.5, 1 - missingFields.length / this.standardFields.length);
    } else {
      confidence = 0;
    }

    // 确定格式类型
    let format: 'standard' | 'minimal' | 'invalid';
    if (hasAllStandard) {
      format = 'standard';
    } else if (hasRequired) {
      format = 'minimal';
    } else {
      format = 'invalid';
    }

    return {
      format,
      missingFields,
      extraFields: extraFields.length > 0 ? extraFields : undefined,
      confidence,
      detectedAt: new Date()
    };
  }

  /**
   * 将非标准JSON转换为标准格式
   * @param rawData 原始JSON数据
   * @param casePath 病例路径
   * @param detectionResult 检测结果
   * @returns 转换结果
   */
  async convertToStandard(
    rawData: any,
    casePath: string,
    detectionResult: DetectionResult
  ): Promise<ConversionResult> {
    const convertedFields: ConvertedFieldInfo[] = [];
    const warnings: string[] = [];
    const timestamp = new Date();

    try {
      // 如果已经是标准格式，直接返回
      if (detectionResult.format === 'standard') {
        return {
          success: true,
          converted: rawData as PatientCaseAnnotation,
          warnings: [],
          convertedFields: [],
          timestamp
        };
      }

      // 如果是无效格式，抛出错误
      if (detectionResult.format === 'invalid') {
        throw new ConversionError(
          '无效的JSON格式，缺少必要的字段',
          casePath,
          rawData,
          'INVALID_FORMAT'
        );
      }

      // 创建基础对象
      const converted: Partial<PatientCaseAnnotation> = {
        ...rawData
      };

      // 转换缺失字段
      for (const field of detectionResult.missingFields) {
        const defaultValue = await this.generateDefaultValue(
          field,
          casePath,
          rawData
        );

        converted[field as keyof PatientCaseAnnotation] = defaultValue.value;
        convertedFields.push({
          fieldName: field,
          originalValue: undefined,
          convertedValue: defaultValue.value,
          isDefault: true
        });

        if (defaultValue.warning) {
          warnings.push(`${field}: ${defaultValue.warning}`);
        }
      }

      // 处理Findings和Diagnosis的特殊情况
      if (!converted.findings || converted.findings === '') {
        converted.findings = '{Need To Fill With Context}' as any;
        warnings.push('findings: 使用占位符，需要手动填写');
      }

      if (!converted.diagnosis || converted.diagnosis === '') {
        converted.diagnosis = '{Need To Fill With Context}' as any;
        warnings.push('diagnosis: 使用占位符，需要手动填写');
      }

      // 确保日期字段为Date类型
      if (converted.createdAt) {
        converted.createdAt = new Date(converted.createdAt as any);
      }
      if (converted.updatedAt) {
        converted.updatedAt = new Date(converted.updatedAt as any);
      }

      // 验证转换后的数据
      this.validateConvertedData(converted, casePath);

      return {
        success: true,
        converted: converted as PatientCaseAnnotation,
        warnings,
        convertedFields,
        timestamp
      };
    } catch (error) {
      if (error instanceof ConversionError) {
        throw error;
      }

      throw new ConversionError(
        `转换失败: ${error instanceof Error ? error.message : '未知错误'}`,
        casePath,
        rawData,
        'CONVERSION_FAILED'
      );
    }
  }

  /**
   * 批量转换目录中的所有JSON文件
   * @param directoryPath 目录路径
   * @param options 转换选项
   * @returns 批量转换结果
   */
  async batchConvert(
    directoryPath: string,
    options: BatchConvertOptions = {}
  ): Promise<BatchConvertResult> {
    const conversionDetails: BatchConvertResult['conversionDetails'] = [];
    let successful = 0;
    let failed = 0;

    // 获取所有annotation.json文件
    const annotationFiles = await this.findAnnotationFiles(directoryPath);

    for (const filePath of annotationFiles) {
      const casePath = path.dirname(filePath);

      try {
        // 读取文件
        const fileContent = await fs.readFile(filePath, 'utf-8');
        const rawData = JSON.parse(fileContent);

        // 检测格式
        const detection = this.detectJsonFormat(rawData);

        // 触发转换前回调
        if (options.onBeforeConvert) {
          await options.onBeforeConvert(casePath, detection);
        }

        // 如果需要转换
        if (detection.format === 'minimal' || detection.format === 'invalid') {
          if (options.enableAutoConvert !== false) {
            const result = await this.convertToStandard(rawData, casePath, detection);

            // 创建备份
            if (options.createBackup !== false) {
              await this.backupOriginalFile(filePath, rawData);
            }

            // 写入转换后的数据
            await fs.writeFile(
              filePath,
              JSON.stringify(result.converted, null, 2),
              'utf-8'
            );

            successful++;
            conversionDetails.push({
              casePath,
              result
            });

            // 触发转换后回调
            if (options.onAfterConvert) {
              await options.onAfterConvert(casePath, result);
            }
          }
        } else {
          successful++;
          conversionDetails.push({
            casePath,
            result: {
              success: true,
              converted: rawData as PatientCaseAnnotation,
              warnings: [],
              convertedFields: [],
              timestamp: new Date()
            }
          });
        }
      } catch (error) {
        failed++;
        const errorMessage = error instanceof Error ? error.message : '未知错误';
        conversionDetails.push({
          casePath,
          result: {
            success: false,
            converted: {} as PatientCaseAnnotation,
            warnings: [errorMessage],
            convertedFields: [],
            timestamp: new Date()
          },
          error: errorMessage
        });

        if (options.onError) {
          await options.onError(casePath, error as Error);
        }
      }
    }

    return {
      totalFiles: annotationFiles.length,
      successful,
      failed,
      conversionDetails
    };
  }

  /**
   * 生成字段的默认值
   * @param fieldName 字段名
   * @param casePath 病例路径
   * @param rawData 原始数据
   * @returns 默认值和警告信息
   */
  private async generateDefaultValue(
    fieldName: string,
    casePath: string,
    rawData: any
  ): Promise<{ value: any; warning?: string }> {
    switch (fieldName) {
      case 'id':
        return {
          value: path.basename(casePath)
        };

      case 'path':
        return {
          value: casePath
        };

      case 'extra_info':
        return {
          value: []
        };

      case 'high_value_images':
        return {
          value: []
        };

      case 'content':
        return {
          value: {}
        };

      case 'createdAt': {
        try {
          const stats = await fs.stat(casePath);
          return {
            value: stats.birthtime
          };
        } catch {
          return {
            value: new Date(),
            warning: '使用当前时间作为创建时间'
          };
        }
      }

      case 'updatedAt':
        return {
          value: new Date()
        };

      case 'annotatedBy':
        return {
          value: 'migrated_user'
        };

      default:
        return {
          value: null,
          warning: `未知字段 ${fieldName}`
        };
    }
  }

  /**
   * 验证转换后的数据
   * @param data 转换后的数据
   * @param casePath 病例路径
   */
  private validateConvertedData(
    data: Partial<PatientCaseAnnotation>,
    casePath: string
  ): void {
    // 验证必填字段
    if (!data.findings) {
      throw new ConversionError(
        '转换后findings字段仍为空',
        casePath,
        data,
        'VALIDATION_FAILED'
      );
    }

    if (!data.diagnosis) {
      throw new ConversionError(
        '转换后diagnosis字段仍为空',
        casePath,
        data,
        'VALIDATION_FAILED'
      );
    }

    // 验证字段类型
    if (data.extra_info && !Array.isArray(data.extra_info)) {
      throw new ConversionError(
        'extra_info必须是数组类型',
        casePath,
        data,
        'VALIDATION_FAILED'
      );
    }

    if (data.high_value_images && !Array.isArray(data.high_value_images)) {
      throw new ConversionError(
        'high_value_images必须是数组类型',
        casePath,
        data,
        'VALIDATION_FAILED'
      );
    }
  }

  /**
   * 查找目录中的所有annotation.json文件
   * @param rootPath 根路径
   * @param maxDepth 最大递归深度
   * @returns annotation.json文件路径列表
   */
  private async findAnnotationFiles(
    rootPath: string,
    maxDepth: number = 3
  ): Promise<string[]> {
    const files: string[] = [];

    async function scanDirectory(dirPath: string, depth: number) {
      if (depth >= maxDepth) return;

      try {
        const entries = await fs.readdir(dirPath, { withFileTypes: true });

        for (const entry of entries) {
          const fullPath = path.join(dirPath, entry.name);

          if (entry.isDirectory()) {
            await scanDirectory(fullPath, depth + 1);
          } else if (entry.isFile() && entry.name === 'annotation.json') {
            files.push(fullPath);
          }
        }
      } catch (error) {
        // 静默处理错误，继续扫描其他目录
        console.warn(`扫描目录失败: ${dirPath}`, error);
      }
    }

    await scanDirectory(rootPath, 0);
    return files;
  }

  /**
   * 备份原始文件
   * @param filePath 文件路径
   * @param originalData 原始数据
   * @returns 备份文件路径
   */
  async backupOriginalFile(filePath: string, originalData: any): Promise<string> {
    const backupDir = path.join(path.dirname(filePath), 'annotation_backups');
    await fs.mkdir(backupDir, { recursive: true });

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFileName = `annotation_backup_${timestamp}.json`;
    const backupFilePath = path.join(backupDir, backupFileName);

    const backupContent = {
      originalFile: filePath,
      backedUpAt: new Date().toISOString(),
      converted: false,
      originalData: originalData
    };

    await fs.writeFile(
      backupFilePath,
      JSON.stringify(backupContent, null, 2),
      'utf-8'
    );

    console.log(`✅ 原始文件已备份至: ${backupFilePath}`);
    return backupFilePath;
  }

  /**
   * 从备份文件恢复原始数据
   * @param backupFilePath 备份文件路径
   * @returns 恢复结果
   */
  async restoreFromBackup(backupFilePath: string): Promise<{
    success: boolean;
    restoredPath: string;
    error?: string;
  }> {
    try {
      // 读取备份文件
      const backupContent = await fs.readFile(backupFilePath, 'utf-8');
      const backup = JSON.parse(backupContent);

      if (!backup.originalFile || !backup.originalData) {
        return {
          success: false,
          restoredPath: '',
          error: '备份文件格式无效'
        };
      }

      // 恢复原始数据
      await fs.writeFile(
        backup.originalFile,
        JSON.stringify(backup.originalData, null, 2),
        'utf-8'
      );

      console.log(`✅ 已从备份恢复: ${backup.originalFile}`);

      return {
        success: true,
        restoredPath: backup.originalFile
      };
    } catch (error) {
      return {
        success: false,
        restoredPath: '',
        error: error instanceof Error ? error.message : '恢复失败'
      };
    }
  }

  /**
   * 列出指定目录的所有备份文件
   * @param casePath 病例目录路径
   * @returns 备份文件列表
   */
  async listBackups(casePath: string): Promise<Array<{
    filePath: string;
    fileName: string;
    backedUpAt: string;
    originalFile: string;
  }>> {
    const backupDir = path.join(casePath, 'annotation_backups');

    try {
      const files = await fs.readdir(backupDir);
      const backups: Array<{
        filePath: string;
        fileName: string;
        backedUpAt: string;
        originalFile: string;
      }> = [];

      for (const file of files) {
        if (file.endsWith('.json')) {
          try {
            const filePath = path.join(backupDir, file);
            const content = await fs.readFile(filePath, 'utf-8');
            const backup = JSON.parse(content);

            backups.push({
              filePath,
              fileName: file,
              backedUpAt: backup.backedUpAt || 'unknown',
              originalFile: backup.originalFile || 'unknown'
            });
          } catch {
            // 跳过无法解析的文件
          }
        }
      }

      // 按时间降序排列
      return backups.sort((a, b) =>
        new Date(b.backedUpAt).getTime() - new Date(a.backedUpAt).getTime()
      );
    } catch {
      return [];
    }
  }

  /**
   * 清理旧备份文件（保留最近N个）
   * @param casePath 病例目录路径
   * @param keepCount 保留数量（默认5个）
   */
  async cleanupOldBackups(casePath: string, keepCount: number = 5): Promise<number> {
    const backups = await this.listBackups(casePath);

    if (backups.length <= keepCount) {
      return 0;
    }

    const toDelete = backups.slice(keepCount);
    let deletedCount = 0;

    for (const backup of toDelete) {
      try {
        await fs.unlink(backup.filePath);
        deletedCount++;
        console.log(`🗑️ 已删除旧备份: ${backup.fileName}`);
      } catch {
        // 忽略删除失败
      }
    }

    return deletedCount;
  }
}

// 导出默认实例
export const jsonCompatibilityService = new JsonCompatibilityService();
