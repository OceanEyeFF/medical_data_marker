/**
 * 病例标注数据服务
 * 处理病例级标注的数据持久化和管理
 */

import fs from 'fs/promises';
import path from 'path';
import {
  PatientCaseAnnotation,
  CaseInfo,
  CreateCaseAnnotationRequest,
  UpdateCaseAnnotationRequest,
  CaseAnnotationQueryParams,
  CaseScanOptions,
  CaseScanResult,
} from '../../types/textAnnotation';
import { FileSystemService } from './fileSystemService.js';
import { jsonRepairService, RepairMethod, RepairResult, RepairAttempt } from './jsonRepairService.js';

/**
 * 转换日志条目接口
 */
interface ConversionLogEntry {
  id: string;
  timestamp: Date;
  casePath: string;
  originalFormat: 'standard' | 'minimal';
  convertedFields: string[];
  warnings: string[];
  success: boolean;
  backupPath?: string;
  userAction?: 'auto' | 'manual';
}

/**
 * 转换信息接口 - 用于前端显示
 */
export interface ConversionMeta {
  /** 是否进行了转换 */
  wasConverted: boolean;

  /** 原始格式类型 */
  originalFormat: 'standard' | 'minimal' | 'invalid';

  /** 缺失的字段列表 */
  missingFields: string[];

  /** 转换后填充的字段 */
  convertedFields: Array<{
    fieldName: string;
    isDefault: boolean;
    originalValue?: any;
    convertedValue: any;
  }>;

  /** 警告信息 */
  warnings: string[];

  /** 备份文件路径 */
  backupPath?: string;

  /** 转换时间戳 */
  timestamp: Date;

  /** 检测置信度 */
  confidence: number;
}

/**
 * 修复信息接口 - 用于前端显示JSON语法修复状态
 */
export interface RepairMeta {
  /** 是否进行了修复 */
  wasRepaired: boolean;

  /** 使用的修复方法 */
  method: RepairMethod;

  /** 所有修复尝试记录 */
  attempts: RepairAttempt[];

  /** 损坏文件保存路径（如果无法修复） */
  corruptedFilePath?: string;

  /** 用户可读的修复消息 */
  message: string;

  /** 修复时间戳 */
  timestamp: Date;
}

/**
 * 病例标注响应（包含元数据）
 */
export interface CaseAnnotationResponse {
  /** 标注数据 */
  annotation: PatientCaseAnnotation | null;

  /** 转换元数据（格式兼容性转换） */
  conversionMeta?: ConversionMeta;

  /** 修复元数据（JSON语法修复） */
  repairMeta?: RepairMeta;
}

/**
 * 病例标注服务类
 */
export class CaseAnnotationService {
  private annotationsCache: Map<string, PatientCaseAnnotation> = new Map();
  private casesCache: Map<string, { cases: CaseInfo[]; timestamp: number }> = new Map();
  private fileSystemService: FileSystemService;
  private scanAbortController: AbortController | null = null;
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5分钟缓存

  constructor() {
    this.fileSystemService = new FileSystemService();
  }

  /**
   * 创建病例标注
   */
  async createCaseAnnotation(
    casePath: string,
    request: CreateCaseAnnotationRequest
  ): Promise<PatientCaseAnnotation> {
    try {
      // 生成标注ID（使用病例路径作为ID）
      const caseId = path.basename(casePath);

      // 构建完整标注对象
      const annotation: PatientCaseAnnotation = {
        id: caseId,
        path: request.path,
        findings: request.findings,
        diagnosis: request.diagnosis,
        extra_info: request.extra_info || [],
        high_value_images: request.high_value_images || [],
        content: request.content || {},
        createdAt: new Date(),
        updatedAt: new Date(),
        annotatedBy: request.annotatedBy || 'current-user',
      };

      // 保存到文件
      await this.saveAnnotationToFile(casePath, annotation);

      // 更新缓存
      this.annotationsCache.set(casePath, annotation);

      return annotation;
    } catch (error) {
      console.error('创建病例标注失败:', error);
      throw new Error(`创建病例标注失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 获取病例标注
   */
  async getCaseAnnotation(casePath: string): Promise<PatientCaseAnnotation | null> {
    try {
      // 先检查缓存
      if (this.annotationsCache.has(casePath)) {
        return this.annotationsCache.get(casePath) || null;
      }

      // 从文件读取
      const annotation = await this.loadAnnotationFromFile(casePath);

      if (annotation) {
        // 更新缓存
        this.annotationsCache.set(casePath, annotation);
      }

      return annotation;
    } catch (error) {
      console.error('获取病例标注失败:', error);
      return null;
    }
  }

  /**
   * 获取病例标注（包含转换元数据）
   * 用于前端显示转换状态提示
   */
  async getCaseAnnotationWithMeta(casePath: string): Promise<CaseAnnotationResponse> {
    try {
      const annotationFilePath = path.join(casePath, 'annotation.json');

      // 检查文件是否存在
      try {
        await fs.access(annotationFilePath);
      } catch {
        return { annotation: null };
      }

      // 读取原始JSON
      const fileContent = await fs.readFile(annotationFilePath, 'utf-8');

      // 尝试解析JSON，如果失败则进行修复
      let rawData: any;
      let repairMeta: RepairMeta | undefined;

      try {
        rawData = JSON.parse(fileContent);
      } catch (parseError) {
        // JSON解析失败，尝试修复
        console.log('🔧 JSON解析失败，启动修复流程...');

        const repairResult = await jsonRepairService.attemptRepair(
          fileContent,
          casePath,
          annotationFilePath
        );

        repairMeta = {
          wasRepaired: repairResult.success,
          method: repairResult.method,
          attempts: repairResult.attempts,
          corruptedFilePath: repairResult.corruptedFilePath,
          message: repairResult.message,
          timestamp: new Date()
        };

        if (!repairResult.success) {
          // 修复失败，返回错误信息
          console.error('❌ JSON修复失败:', repairResult.message);
          return {
            annotation: null,
            repairMeta,
            conversionMeta: {
              wasConverted: false,
              originalFormat: 'invalid',
              missingFields: [],
              convertedFields: [],
              warnings: [`JSON语法错误无法修复: ${repairResult.message}`],
              timestamp: new Date(),
              confidence: 0
            }
          };
        }

        // 修复成功，使用修复后的数据
        console.log(`✅ JSON修复成功 (方法: ${repairResult.method})`);
        rawData = repairResult.data;

        // 将修复后的数据保存到文件
        try {
          await fs.writeFile(
            annotationFilePath,
            JSON.stringify(rawData, null, 2),
            'utf-8'
          );
          console.log('✅ 修复后的数据已保存到文件');
        } catch (writeError) {
          console.error('保存修复后数据失败:', writeError);
        }
      }

      // 导入JSON兼容性服务
      const { jsonCompatibilityService } = await import('./jsonCompatibilityService.js');

      // 格式检测
      const detection = jsonCompatibilityService.detectJsonFormat(rawData);

      // 标准格式直接返回
      if (detection.format === 'standard') {
        const annotation = rawData as PatientCaseAnnotation;
        annotation.createdAt = new Date(annotation.createdAt);
        annotation.updatedAt = new Date(annotation.updatedAt);

        // 更新缓存
        this.annotationsCache.set(casePath, annotation);

        return {
          annotation,
          repairMeta,
          conversionMeta: {
            wasConverted: false,
            originalFormat: 'standard',
            missingFields: [],
            convertedFields: [],
            warnings: [],
            timestamp: new Date(),
            confidence: detection.confidence
          }
        };
      }

      // 需要转换的格式
      if (detection.format === 'minimal') {
        const conversion = await jsonCompatibilityService.convertToStandard(
          rawData,
          casePath,
          detection
        );

        if (conversion.success) {
          // 备份原始文件
          const backupPath = await jsonCompatibilityService.backupOriginalFile(
            annotationFilePath,
            rawData
          );

          // 保存转换后的数据到文件
          await fs.writeFile(
            annotationFilePath,
            JSON.stringify(conversion.converted, null, 2),
            'utf-8'
          );

          // 记录转换日志
          this.logConversion({
            id: this.generateId(),
            timestamp: new Date(),
            casePath,
            originalFormat: 'minimal',
            convertedFields: conversion.convertedFields.map(f => f.fieldName),
            warnings: conversion.warnings,
            success: true,
            backupPath,
            userAction: 'auto'
          });

          // 处理日期字段
          const convertedData = conversion.converted;
          convertedData.createdAt = new Date(convertedData.createdAt);
          convertedData.updatedAt = new Date(convertedData.updatedAt);

          // 更新缓存
          this.annotationsCache.set(casePath, convertedData);

          return {
            annotation: convertedData,
            repairMeta,
            conversionMeta: {
              wasConverted: true,
              originalFormat: 'minimal',
              missingFields: detection.missingFields,
              convertedFields: conversion.convertedFields,
              warnings: conversion.warnings,
              backupPath,
              timestamp: conversion.timestamp,
              confidence: detection.confidence
            }
          };
        }
      }

      // 无效格式
      return {
        annotation: null,
        repairMeta,
        conversionMeta: {
          wasConverted: false,
          originalFormat: 'invalid',
          missingFields: detection.missingFields,
          convertedFields: [],
          warnings: ['JSON格式无效，缺少必要字段：findings 和 diagnosis'],
          timestamp: new Date(),
          confidence: detection.confidence
        }
      };
    } catch (error) {
      console.error('获取病例标注失败:', error);
      // 抛出异常而不是返回 null，确保错误能传播到IPC层
      throw new Error(`加载标注文件失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 更新病例标注
   */
  async updateCaseAnnotation(
    casePath: string,
    updates: Partial<UpdateCaseAnnotationRequest>
  ): Promise<PatientCaseAnnotation> {
    try {
      // 获取现有标注
      const existingAnnotation = await this.getCaseAnnotation(casePath);

      if (!existingAnnotation) {
        throw new Error('病例标注不存在');
      }

      // 合并更新
      const updatedAnnotation: PatientCaseAnnotation = {
        ...existingAnnotation,
        ...updates,
        updatedAt: new Date(),
      };

      // 保存到文件
      await this.saveAnnotationToFile(casePath, updatedAnnotation);

      // 更新缓存
      this.annotationsCache.set(casePath, updatedAnnotation);

      return updatedAnnotation;
    } catch (error) {
      console.error('更新病例标注失败:', error);
      throw new Error(`更新病例标注失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 删除病例标注
   */
  async deleteCaseAnnotation(casePath: string): Promise<void> {
    try {
      const annotationFilePath = path.join(casePath, 'annotation.json');

      // 删除文件
      await fs.unlink(annotationFilePath);

      // 从缓存移除
      this.annotationsCache.delete(casePath);
    } catch (error) {
      console.error('删除病例标注失败:', error);
      throw new Error(`删除病例标注失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 搜索病例标注
   */
  async searchCaseAnnotations(
    query: CaseAnnotationQueryParams
  ): Promise<PatientCaseAnnotation[]> {
    try {
      // 简化实现：返回所有标注
      // 实际实现中可以根据查询参数进行过滤
      const allAnnotations = Array.from(this.annotationsCache.values());

      let filteredAnnotations = allAnnotations;

      // 按模态过滤
      if (query.modality) {
        filteredAnnotations = filteredAnnotations.filter(annotation =>
          annotation.path.includes(query.modality!)
        );
      }

      // 按搜索文本过滤
      if (query.searchText) {
        const searchLower = query.searchText.toLowerCase();
        filteredAnnotations = filteredAnnotations.filter(annotation =>
          annotation.findings.toLowerCase().includes(searchLower) ||
          annotation.diagnosis.toLowerCase().includes(searchLower) ||
          annotation.extra_info.some(tag => tag.toLowerCase().includes(searchLower))
        );
      }

      // 按日期范围过滤
      if (query.dateRange) {
        const { start, end } = query.dateRange;
        filteredAnnotations = filteredAnnotations.filter(annotation => {
          const annotationDate = new Date(annotation.updatedAt);
          return annotationDate >= start && annotationDate <= end;
        });
      }

      // 分页
      if (query.limit !== undefined || query.offset !== undefined) {
        const offset = query.offset || 0;
        const limit = query.limit || filteredAnnotations.length;
        filteredAnnotations = filteredAnnotations.slice(offset, offset + limit);
      }

      return filteredAnnotations;
    } catch (error) {
      console.error('搜索病例标注失败:', error);
      throw new Error(`搜索病例标注失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 批量更新病例标注
   */
  async batchUpdateCaseAnnotations(
    casePaths: string[],
    updates: Partial<PatientCaseAnnotation>
  ): Promise<void> {
    try {
      const updatePromises = casePaths.map(casePath =>
        this.updateCaseAnnotation(casePath, updates)
      );

      await Promise.all(updatePromises);
    } catch (error) {
      console.error('批量更新病例标注失败:', error);
      throw new Error(`批量更新病例标注失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 扫描病例列表（基础版本）
   */
  async scanCases(rootPath: string): Promise<CaseInfo[]> {
    const result = await this.scanCasesWithOptions(rootPath, { useCache: false });
    return result.cases;
  }

  /**
   * 扫描病例列表（增强版本）
   */
  async scanCasesWithOptions(rootPath: string, options: CaseScanOptions = {}): Promise<CaseScanResult> {
    const startTime = Date.now();
    this.scanAbortController = new AbortController();

    try {
      // 检查缓存
      if (options.useCache !== false) {
        const cached = this.getCachedCases(rootPath);
        if (cached) {
          const filtered = this.applyFiltersAndSort(cached, options);
          const paginated = this.applyPagination(filtered, options.pagination);

          return {
            cases: paginated.cases,
            total: filtered.length,
            page: options.pagination?.page || 1,
            pageSize: options.pagination?.pageSize || filtered.length,
            hasMore: filtered.length > (options.pagination?.page || 1) * (options.pagination?.pageSize || filtered.length),
            scanTime: Date.now() - startTime,
          };
        }
      }

      const allCases: CaseInfo[] = [];
      const totalDirs = await this.countDirectories(rootPath);
      let processedDirs = 0;

      // 递归扫描
      await this.scanDirectoryRecursive(rootPath, 0, allCases, 3, {
        abortController: this.scanAbortController,
        onProgress: (progress) => {
          processedDirs++;
          const overallProgress = Math.floor((processedDirs / totalDirs) * 100);
          options.onProgress?.(overallProgress);
        },
      });

      // 应用过滤、排序和分页
      const filtered = this.applyFiltersAndSort(allCases, options);
      const paginated = this.applyPagination(filtered, options.pagination);

      // 更新缓存
      if (options.useCache !== false) {
        this.updateCache(rootPath, allCases);
      }

      return {
        cases: paginated.cases,
        total: filtered.length,
        page: options.pagination?.page || 1,
        pageSize: options.pagination?.pageSize || filtered.length,
        hasMore: filtered.length > (options.pagination?.page || 1) * (options.pagination?.pageSize || filtered.length),
        scanTime: Date.now() - startTime,
      };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('扫描已取消');
      }
      console.error('扫描病例列表失败:', error);
      throw new Error(`扫描病例列表失败: ${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      this.scanAbortController = null;
    }
  }

  /**
   * 取消当前扫描
   */
  cancelScan(): void {
    if (this.scanAbortController) {
      this.scanAbortController.abort();
      this.scanAbortController = null;
    }
  }

  /**
   * 递归扫描目录
   */
  private async scanDirectoryRecursive(
    dirPath: string,
    depth: number,
    cases: CaseInfo[],
    maxDepth: number = 3,
    options?: {
      abortController?: AbortController;
      onProgress?: (progress: number) => void;
    }
  ): Promise<void> {
    try {
      // 检查是否取消
      if (options?.abortController?.signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      // 限制扫描深度（第三级文件夹作为病例）
      if (depth >= maxDepth) {
        // 这是第三级文件夹，即一个病例
        const caseId = path.basename(dirPath);
        const relativePath = path.relative(path.dirname(path.dirname(path.dirname(dirPath))), dirPath);

        // 获取该病例下的DICOM文件
        const dicomFiles = await this.fileSystemService.getDicomFiles(dirPath);

        // 检查是否有标注文件
        const hasAnnotation = await this.checkAnnotationExists(dirPath);

        // 获取最后修改时间
        let lastModified = new Date();
        try {
          const stats = await fs.stat(dirPath);
          lastModified = stats.mtime;
        } catch (e) {
          // 忽略错误
        }

        cases.push({
          id: caseId,
          path: relativePath,
          modality: this.extractModality(dirPath),
          imageCount: dicomFiles.length,
          hasAnnotation,
          lastModified,
          images: dicomFiles,
        });

        // 触发进度回调
        options?.onProgress?.(depth * 10);

        return;
      }

      // 读取目录内容
      const entries = await fs.readdir(dirPath, { withFileTypes: true });

      // 并行处理子目录
      const subdirPromises = entries
        .filter(entry => entry.isDirectory())
        .map(entry => {
          const subdirPath = path.join(dirPath, entry.name);
          return this.scanDirectoryRecursive(subdirPath, depth + 1, cases, maxDepth, options);
        });

      await Promise.all(subdirPromises);
    } catch (error) {
      // 检查是否为取消错误
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error;
      }
      console.error(`扫描目录失败 ${dirPath}:`, error);
      // 静默处理错误，继续扫描其他目录
    }
  }

  /**
   * 从路径中提取模态类型
   */
  private extractModality(dirPath: string): string {
    // 假设模态类型在路径的第二级
    const parts = dirPath.split(path.sep);
    if (parts.length >= 2) {
      return parts[parts.length - 2];
    }
    return 'Unknown';
  }

  /**
   * 检查病例标注是否存在
   */
  private async checkAnnotationExists(casePath: string): Promise<boolean> {
    try {
      const annotationFilePath = path.join(casePath, 'annotation.json');
      await fs.access(annotationFilePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 保存标注到文件（原子操作）
   */
  private async saveAnnotationToFile(
    casePath: string,
    annotation: PatientCaseAnnotation
  ): Promise<void> {
    try {
      const annotationFilePath = path.join(casePath, 'annotation.json');
      const tempFilePath = annotationFilePath + '.tmp';

      // 写入临时文件
      await fs.writeFile(
        tempFilePath,
        JSON.stringify(annotation, null, 2),
        'utf-8'
      );

      // 原子性重命名
      await fs.rename(tempFilePath, annotationFilePath);
    } catch (error) {
      console.error('保存标注文件失败:', error);
      throw error;
    }
  }

  /**
   * 从文件加载标注
   * @param casePath 病例路径
   * @param options 加载选项
   * @returns 病例标注数据
   */
  private async loadAnnotationFromFile(
    casePath: string,
    options?: {
      enableCompatibility?: boolean; // 默认true
      autoConvert?: boolean;         // 默认true
      backupOriginal?: boolean;      // 默认true
      enableRepair?: boolean;        // 默认true - 是否启用JSON修复
    }
  ): Promise<PatientCaseAnnotation | null> {
    try {
      const annotationFilePath = path.join(casePath, 'annotation.json');
      const fileContent = await fs.readFile(annotationFilePath, 'utf-8');

      // 尝试解析JSON，如果失败则进行修复
      let rawData: any;

      try {
        rawData = JSON.parse(fileContent);
      } catch (parseError) {
        // JSON解析失败
        if (options?.enableRepair === false) {
          console.error('JSON解析失败（修复已禁用）:', parseError);
          return null;
        }

        // 尝试修复
        console.log('🔧 JSON解析失败，启动修复流程...');
        const repairResult = await jsonRepairService.attemptRepair(
          fileContent,
          casePath,
          annotationFilePath
        );

        if (!repairResult.success) {
          console.error('❌ JSON修复失败:', repairResult.message);
          return null;
        }

        console.log(`✅ JSON修复成功 (方法: ${repairResult.method})`);
        rawData = repairResult.data;

        // 将修复后的数据保存到文件
        try {
          await fs.writeFile(
            annotationFilePath,
            JSON.stringify(rawData, null, 2),
            'utf-8'
          );
          console.log('✅ 修复后的数据已保存到文件');
        } catch (writeError) {
          console.error('保存修复后数据失败:', writeError);
        }
      }

      // 导入JSON兼容性服务
      const { jsonCompatibilityService } = await import('./jsonCompatibilityService.js');

      // 1. 格式检测
      const detection = jsonCompatibilityService.detectJsonFormat(rawData);

      // 2. 兼容性处理
      if (options?.enableCompatibility !== false && detection.format === 'minimal') {
        // 自动转换
        const conversion = await jsonCompatibilityService.convertToStandard(
          rawData,
          casePath,
          detection
        );

        if (conversion.success) {
          // 备份原始文件
          if (options?.backupOriginal !== false) {
            await jsonCompatibilityService.backupOriginalFile(annotationFilePath, rawData);
          }

          // 记录转换日志
          this.logConversion({
            id: this.generateId(),
            timestamp: new Date(),
            casePath,
            originalFormat: 'minimal',
            convertedFields: conversion.convertedFields.map(f => f.fieldName),
            warnings: conversion.warnings,
            success: true,
            backupPath: path.join(casePath, 'annotation_backups'),
            userAction: 'auto'
          });

          // 使用转换后的数据
          const convertedData = conversion.converted;

          // 转换日期字段
          convertedData.createdAt = new Date(convertedData.createdAt);
          convertedData.updatedAt = new Date(convertedData.updatedAt);

          return convertedData;
        }
      }

      // 3. 标准格式直接解析
      const annotation = rawData as PatientCaseAnnotation;
      annotation.createdAt = new Date(annotation.createdAt);
      annotation.updatedAt = new Date(annotation.updatedAt);

      return annotation;
    } catch (error) {
      console.error('加载标注文件失败:', error);
      return null;
    }
  }

  /**
   * 导出单个病例标注
   */
  async exportCaseAnnotation(casePath: string): Promise<string> {
    try {
      const annotation = await this.getCaseAnnotation(casePath);
      if (!annotation) {
        throw new Error('病例标注不存在');
      }

      const exportData = {
        version: '2.0.0',
        exportedAt: new Date().toISOString(),
        casePath: path.relative(await this.getRootPath(casePath), casePath),
        annotation,
      };

      return JSON.stringify(exportData, null, 2);
    } catch (error) {
      console.error('导出病例标注失败:', error);
      throw new Error(`导出病例标注失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 批量导出病例标注
   */
  async exportCasesJSON(
    casePaths?: string[],
    query?: CaseAnnotationQueryParams
  ): Promise<string> {
    try {
      let cases: CaseInfo[];

      if (casePaths && casePaths.length > 0) {
        // 导出指定病例
        cases = [];
        for (const casePath of casePaths) {
          const caseId = path.basename(casePath);
          const dicomFiles = await this.fileSystemService.getDicomFiles(casePath);
          const hasAnnotation = await this.checkAnnotationExists(casePath);
          cases.push({
            id: caseId,
            path: path.relative(await this.getRootPath(casePath), casePath),
            modality: this.extractModality(casePath),
            imageCount: dicomFiles.length,
            hasAnnotation,
            lastModified: new Date(),
            images: dicomFiles,
          });
        }
      } else if (query) {
        // 根据查询条件导出
        const annotations = await this.searchCaseAnnotations(query);
        cases = annotations.map(a => ({
          id: a.id,
          path: a.path,
          modality: this.extractModality(a.path),
          imageCount: 0,
          hasAnnotation: true,
          lastModified: a.updatedAt,
          images: [],
        }));
      } else {
        // 导出所有病例
        const rootPath = await this.getRootPath(casePaths?.[0] || '');
        cases = await this.scanCases(rootPath);
      }

      const exportData: {
        version: string;
        exportedAt: string;
        totalCases: number;
        cases: Array<{ casePath: string; annotation: PatientCaseAnnotation }>;
      } = {
        version: '2.0.0',
        exportedAt: new Date().toISOString(),
        totalCases: cases.length,
        cases: [],
      };

      for (const caseInfo of cases) {
        const fullCasePath = path.isAbsolute(caseInfo.path)
          ? caseInfo.path
          : path.join(await this.getRootPath(caseInfo.path), caseInfo.path);
        const annotation = await this.getCaseAnnotation(fullCasePath);
        if (annotation) {
          exportData.cases.push({
            casePath: caseInfo.path,
            annotation,
          });
        }
      }

      return JSON.stringify(exportData, null, 2);
    } catch (error) {
      console.error('批量导出病例标注失败:', error);
      throw new Error(`批量导出失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 导入病例标注
   */
  async importCasesJSON(jsonData: string, rootPath?: string): Promise<{ imported: number; skipped: number }> {
    try {
      const importData = JSON.parse(jsonData);

      // 验证导入数据格式
      if (!importData.version || !importData.cases || !Array.isArray(importData.cases)) {
        throw new Error('导入数据格式错误');
      }

      let importedCount = 0;
      let skippedCount = 0;
      const basePath = rootPath || await this.getRootPath(importData.cases[0]?.casePath || '');

      for (const caseData of importData.cases) {
        try {
          const casePath = path.isAbsolute(caseData.casePath)
            ? caseData.casePath
            : path.join(basePath, caseData.casePath);

          // 验证病例路径
          if (!await this.fileSystemService.pathExists(casePath)) {
            console.warn(`病例文件夹不存在，跳过: ${caseData.casePath}`);
            skippedCount++;
            continue;
          }

          // 验证标注数据
          this.validateCaseAnnotation(caseData.annotation);

          // 导入标注
          await this.createCaseAnnotation(casePath, {
            path: caseData.annotation.path,
            findings: caseData.annotation.findings,
            diagnosis: caseData.annotation.diagnosis,
            extra_info: caseData.annotation.extra_info,
            high_value_images: caseData.annotation.high_value_images,
            content: caseData.annotation.content,
            annotatedBy: caseData.annotation.annotatedBy
          });
          importedCount++;
        } catch (error) {
          console.warn(`导入病例失败 ${caseData.casePath}:`, error);
          skippedCount++;
        }
      }

      console.log(`✅ 导入完成: 成功 ${importedCount} 个, 跳过 ${skippedCount} 个`);
      return { imported: importedCount, skipped: skippedCount };
    } catch (error) {
      console.error('导入JSON失败:', error);
      throw new Error(`导入失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 获取统计信息
   */
  async getStats(rootPath?: string): Promise<any> {
    try {
      const cases = await this.scanCases(rootPath || await this.getRootPath(''));
      const annotations = await this.searchCaseAnnotations({});

      // 基本统计
      const totalCases = cases.length;
      const annotatedCases = annotations.length;
      const annotationRate = totalCases > 0 ? (annotatedCases / totalCases) : 0;

      // 按模态统计
      const byModality: { [key: string]: { total: number; annotated: number } } = {};
      cases.forEach(caseInfo => {
        if (!byModality[caseInfo.modality]) {
          byModality[caseInfo.modality] = { total: 0, annotated: 0 };
        }
        byModality[caseInfo.modality].total++;
        if (caseInfo.hasAnnotation) {
          byModality[caseInfo.modality].annotated++;
        }
      });

      // 按征象关键词统计
      const findingsMap = new Map<string, number>();
      annotations.forEach(annotation => {
        const keywords = this.extractKeywords(annotation.findings);
        keywords.forEach(keyword => {
          findingsMap.set(keyword, (findingsMap.get(keyword) || 0) + 1);
        });
      });

      const byFindings = Array.from(findingsMap.entries())
        .map(([keyword, count]) => ({ keyword, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 20);

      // 按诊断关键词统计
      const diagnosisMap = new Map<string, number>();
      annotations.forEach(annotation => {
        const keywords = this.extractKeywords(annotation.diagnosis);
        keywords.forEach(keyword => {
          diagnosisMap.set(keyword, (diagnosisMap.get(keyword) || 0) + 1);
        });
      });

      const byDiagnosis = Array.from(diagnosisMap.entries())
        .map(([keyword, count]) => ({ keyword, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 20);

      // 时间统计
      const timestamps = annotations.map(a => a.updatedAt.getTime());
      const timeRange = {
        earliest: timestamps.length > 0 ? new Date(Math.min(...timestamps)) : null,
        latest: timestamps.length > 0 ? new Date(Math.max(...timestamps)) : null
      };

      // 标注者统计
      const annotatorMap = new Map<string, number>();
      annotations.forEach(annotation => {
        const annotator = annotation.annotatedBy;
        annotatorMap.set(annotator, (annotatorMap.get(annotator) || 0) + 1);
      });

      const byAnnotator = Array.from(annotatorMap.entries())
        .map(([annotator, count]) => ({ annotator, count }))
        .sort((a, b) => b.count - a.count);

      return {
        totalCases,
        annotatedCases,
        annotationRate,
        byModality,
        byFindings,
        byDiagnosis,
        timeRange,
        byAnnotator
      };
    } catch (error) {
      console.error('获取统计信息失败:', error);
      throw new Error(`获取统计信息失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 创建备份
   */
  async createBackup(rootPath?: string): Promise<string> {
    try {
      const dataDir = path.join(process.env.HOME || process.env.USERPROFILE || '.', '.medical-data-marker');
      await fs.mkdir(dataDir, { recursive: true });

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupDir = path.join(dataDir, 'backups');
      await fs.mkdir(backupDir, { recursive: true });
      const backupFile = path.join(backupDir, `backup-${timestamp}.json`);

      // 导出所有病例标注
      const exportData = await this.exportCasesJSON();

      // 写入备份文件
      await fs.writeFile(backupFile, exportData, 'utf-8');

      console.log(`✅ 备份创建成功: ${backupFile}`);
      return backupFile;
    } catch (error) {
      console.error('创建备份失败:', error);
      throw new Error(`创建备份失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 从备份恢复数据
   */
  async restoreFromBackup(backupFile: string, rootPath?: string): Promise<{ restored: number; skipped: number }> {
    try {
      // 验证备份文件
      if (!await this.fileSystemService.pathExists(backupFile)) {
        throw new Error('备份文件不存在');
      }

      // 读取备份数据
      const backupData = await fs.readFile(backupFile, 'utf-8');

      // 导入数据
      const result = await this.importCasesJSON(backupData, rootPath);

      console.log(`✅ 数据恢复完成: 成功 ${result.imported} 个, 跳过 ${result.skipped} 个`);
      return { restored: result.imported, skipped: result.skipped };
    } catch (error) {
      console.error('恢复数据失败:', error);
      throw new Error(`恢复数据失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 验证病例标注数据
   */
  private validateCaseAnnotation(annotation: any): void {
    // 基本结构验证
    if (!annotation || typeof annotation !== 'object') {
      throw new Error('病例标注数据格式错误: 不是对象');
    }

    // 必填字段验证
    const requiredFields = ['id', 'findings', 'diagnosis'];
    for (const field of requiredFields) {
      if (!annotation.hasOwnProperty(field)) {
        throw new Error(`病例标注缺少必填字段: ${field}`);
      }
    }

    // 类型验证
    if (typeof annotation.id !== 'string') {
      throw new Error('病例ID必须是字符串');
    }
    if (typeof annotation.findings !== 'string') {
      throw new Error('征象描述必须是字符串');
    }
    if (typeof annotation.diagnosis !== 'string') {
      throw new Error('诊断结论必须是字符串');
    }

    // 数组字段验证
    if (annotation.extra_info && !Array.isArray(annotation.extra_info)) {
      throw new Error('额外信息必须是数组');
    }
    if (annotation.high_value_images && !Array.isArray(annotation.high_value_images)) {
      throw new Error('高价值图像必须是数组');
    }

    // 内容验证
    if (annotation.findings.length < 10) {
      throw new Error('征象描述至少10个字符');
    }
    if (annotation.diagnosis.length < 10) {
      throw new Error('诊断结论至少10个字符');
    }
  }

  /**
   * 提取关键词
   */
  private extractKeywords(text: string): string[] {
    // 简单的关键词提取
    const keywords = text.match(/\b\w{2,}\b/g) || [];
    const stopWords = new Set(['可见', '未见', '明显', '建议', '复查', '对称', '正常', '检查', '显示']);
    return keywords.filter(keyword => !stopWords.has(keyword));
  }

  /**
   * 获取根路径
   */
  private async getRootPath(casePath: string): Promise<string> {
    // 尝试从casePath推导根路径
    if (!casePath) return '';

    const parts = casePath.split(path.sep);
    if (parts.length >= 3) {
      // 假设根路径是第三级文件夹的父目录
      return path.join(...parts.slice(0, parts.length - 2));
    }
    return path.dirname(casePath);
  }

  /**
   * 应用过滤和排序
   */
  private applyFiltersAndSort(cases: CaseInfo[], options: CaseScanOptions): CaseInfo[] {
    let filtered = [...cases];

    // 应用过滤条件
    if (options.filters) {
      if (options.filters.modality) {
        filtered = filtered.filter(c => c.modality === options.filters!.modality);
      }
      if (options.filters.hasAnnotation !== undefined) {
        filtered = filtered.filter(c => c.hasAnnotation === options.filters!.hasAnnotation);
      }
      if (options.filters.dateFrom) {
        filtered = filtered.filter(c => c.lastModified >= options.filters!.dateFrom!);
      }
      if (options.filters.dateTo) {
        filtered = filtered.filter(c => c.lastModified <= options.filters!.dateTo!);
      }
    }

    // 应用搜索
    if (options.searchQuery) {
      const query = options.searchQuery.toLowerCase();
      filtered = filtered.filter(c =>
        c.id.toLowerCase().includes(query) ||
        c.modality.toLowerCase().includes(query) ||
        c.path.toLowerCase().includes(query)
      );
    }

    // 应用排序
    const sortBy = options.sortBy || 'id';
    const sortOrder = options.sortOrder || 'asc';

    filtered.sort((a, b) => {
      let valueA: any, valueB: any;

      switch (sortBy) {
        case 'id':
          valueA = a.id;
          valueB = b.id;
          break;
        case 'modality':
          valueA = a.modality;
          valueB = b.modality;
          break;
        case 'imageCount':
          valueA = a.imageCount;
          valueB = b.imageCount;
          break;
        case 'lastModified':
          valueA = a.lastModified.getTime();
          valueB = b.lastModified.getTime();
          break;
        default:
          return 0;
      }

      if (valueA < valueB) return sortOrder === 'asc' ? -1 : 1;
      if (valueA > valueB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered;
  }

  /**
   * 应用分页
   */
  private applyPagination(cases: CaseInfo[], pagination?: { page: number; pageSize: number }): { cases: CaseInfo[]; total: number } {
    if (!pagination) {
      return { cases, total: cases.length };
    }

    const { page, pageSize } = pagination;
    const start = (page - 1) * pageSize;
    const end = start + pageSize;

    return {
      cases: cases.slice(start, end),
      total: cases.length,
    };
  }

  /**
   * 获取缓存的病例
   */
  private getCachedCases(rootPath: string): CaseInfo[] | null {
    const cached = this.casesCache.get(rootPath);
    if (!cached) return null;

    // 检查缓存是否过期
    if (Date.now() - cached.timestamp > this.CACHE_TTL) {
      this.casesCache.delete(rootPath);
      return null;
    }

    return cached.cases;
  }

  /**
   * 更新缓存
   */
  private updateCache(rootPath: string, cases: CaseInfo[]): void {
    this.casesCache.set(rootPath, {
      cases,
      timestamp: Date.now(),
    });
  }

  /**
   * 统计目录数量
   */
  private async countDirectories(rootPath: string): Promise<number> {
    try {
      let count = 0;
      await this.countDirectoriesRecursive(rootPath, 0, () => count++);
      return count;
    } catch {
      return 100; // 默认值
    }
  }

  /**
   * 递归统计目录数量
   */
  private async countDirectoriesRecursive(dirPath: string, depth: number, counter: () => void): Promise<void> {
    if (depth >= 3) return;

    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      const subdirs = entries.filter(entry => entry.isDirectory());

      for (const subdir of subdirs) {
        counter();
        await this.countDirectoriesRecursive(path.join(dirPath, subdir.name), depth + 1, counter);
      }
    } catch {
      // 静默处理错误
    }
  }

  /**
   * 生成唯一ID
   */
  private generateId(): string {
    return `conv_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * 记录转换日志
   * @param entry 日志条目
   */
  private logConversion(entry: ConversionLogEntry): void {
    const logFile = path.join(
      process.env.HOME || process.env.USERPROFILE || '.',
      '.medical-data-marker',
      'logs',
      'json_conversion.json'
    );

    // 异步写入日志
    this.writeLogEntry(logFile, entry).catch(error => {
      console.error('写入转换日志失败:', error);
    });
  }

  /**
   * 写入日志条目
   * @param logFile 日志文件路径
   * @param entry 日志条目
   */
  private async writeLogEntry(logFile: string, entry: ConversionLogEntry): Promise<void> {
    try {
      const logDir = path.dirname(logFile);
      await fs.mkdir(logDir, { recursive: true });

      let existingLogs: ConversionLogEntry[] = [];

      try {
        const logContent = await fs.readFile(logFile, 'utf-8');
        existingLogs = JSON.parse(logContent);
        if (!Array.isArray(existingLogs)) {
          existingLogs = [];
        }
      } catch {
        // 文件不存在或解析失败，使用空数组
        existingLogs = [];
      }

      // 添加新日志
      existingLogs.push(entry);

      // 限制日志数量（保留最近1000条）
      if (existingLogs.length > 1000) {
        existingLogs = existingLogs.slice(-1000);
      }

      // 写入文件
      await fs.writeFile(
        logFile,
        JSON.stringify(existingLogs, null, 2),
        'utf-8'
      );

      console.log(`✅ 转换日志已记录: ${entry.casePath}`);
    } catch (error) {
      console.error('写入转换日志失败:', error);
    }
  }
}

// 导出默认实例（向后兼容）
export const caseAnnotationService = new CaseAnnotationService();
