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
} from '../../types/textAnnotation';
import { FileSystemService } from './fileSystemService.js';

/**
 * 病例标注服务类
 */
export class CaseAnnotationService {
  private annotationsCache: Map<string, PatientCaseAnnotation> = new Map();
  private fileSystemService: FileSystemService;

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
   * 扫描病例列表
   */
  async scanCases(rootPath: string): Promise<CaseInfo[]> {
    try {
      const cases: CaseInfo[] = [];

      // 递归扫描第三级文件夹作为病例
      await this.scanDirectoryRecursive(rootPath, 0, cases);

      return cases;
    } catch (error) {
      console.error('扫描病例列表失败:', error);
      throw new Error(`扫描病例列表失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 递归扫描目录
   */
  private async scanDirectoryRecursive(
    dirPath: string,
    depth: number,
    cases: CaseInfo[],
    maxDepth: number = 3
  ): Promise<void> {
    try {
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

        return;
      }

      // 读取目录内容
      const entries = await fs.readdir(dirPath, { withFileTypes: true });

      // 并行处理子目录
      const subdirPromises = entries
        .filter(entry => entry.isDirectory())
        .map(entry => {
          const subdirPath = path.join(dirPath, entry.name);
          return this.scanDirectoryRecursive(subdirPath, depth + 1, cases, maxDepth);
        });

      await Promise.all(subdirPromises);
    } catch (error) {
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
   */
  private async loadAnnotationFromFile(
    casePath: string
  ): Promise<PatientCaseAnnotation | null> {
    try {
      const annotationFilePath = path.join(casePath, 'annotation.json');
      const fileContent = await fs.readFile(annotationFilePath, 'utf-8');
      const annotation = JSON.parse(fileContent) as PatientCaseAnnotation;

      // 转换日期字段
      annotation.createdAt = new Date(annotation.createdAt);
      annotation.updatedAt = new Date(annotation.updatedAt);

      return annotation;
    } catch (error) {
      // 文件不存在或解析失败
      return null;
    }
  }
}

// 导出默认实例（向后兼容）
export const caseAnnotationService = new CaseAnnotationService();
