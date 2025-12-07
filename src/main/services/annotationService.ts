/**
 * 标注数据服务
 * 主进程中的标注数据管理服务
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { app } from 'electron';
import type {
  TextAnnotation,
  AnnotationConfig,
  CreateAnnotationRequest,
  UpdateAnnotationRequest,
  CreateConfigRequest,
} from '../../types/textAnnotation';

export class AnnotationService {
  private dataDir: string;
  private annotationsFile: string;
  private configsFile: string;

  constructor() {
    // 设置数据目录
    this.dataDir = path.join(app.getPath('userData'), 'annotations');
    this.annotationsFile = path.join(this.dataDir, 'annotations.json');
    this.configsFile = path.join(this.dataDir, 'configs.json');
  }

  /**
   * 初始化服务
   */
  async initialize(): Promise<void> {
    try {
      // 创建数据目录
      await fs.mkdir(this.dataDir, { recursive: true });

      // 初始化标注文件
      try {
        await fs.access(this.annotationsFile);
      } catch {
        await this.saveAnnotations([]);
      }

      // 初始化配置文件，如果不存在则创建默认配置
      try {
        await fs.access(this.configsFile);
        // 检查配置文件是否为空，如果为空则创建默认配置
        const configsData = await fs.readFile(this.configsFile, 'utf-8');
        if (!configsData.trim()) {
          console.log('[AnnotationService] 配置文件为空，创建默认配置');
          await this.resetConfigsToDefaults();
        }
      } catch {
        console.log('[AnnotationService] 配置文件不存在，创建默认配置');
        await this.resetConfigsToDefaults();
      }

      console.log('✅ 标注服务初始化完成');
    } catch (error) {
      console.error('❌ 标注服务初始化失败:', error);
      throw error;
    }
  }

  // ===== 标注数据操作 =====

  /**
   * 获取所有标注
   */
  async getAllAnnotations(): Promise<TextAnnotation[]> {
    try {
      const data = await fs.readFile(this.annotationsFile, 'utf-8');
      const annotations = JSON.parse(data) as TextAnnotation[];

      // 转换日期字符串为Date对象
      return annotations.map(annotation => ({
        ...annotation,
        createdAt: new Date(annotation.createdAt),
        updatedAt: new Date(annotation.updatedAt),
      }));
    } catch (error) {
      console.error('读取标注数据失败:', error);
      return [];
    }
  }

  /**
   * 根据图像路径获取标注
   */
  async getAnnotationsByImage(imagePath: string): Promise<TextAnnotation[]> {
    const allAnnotations = await this.getAllAnnotations();
    return allAnnotations.filter(a => a.imagePath === imagePath && a.status === 'active');
  }

  /**
   * 创建标注
   */
  async createAnnotation(request: CreateAnnotationRequest): Promise<TextAnnotation> {
    const annotations = await this.getAllAnnotations();

    const annotation: TextAnnotation = {
      id: this.generateId(),
      imagePath: request.imagePath,
      imageFileName: path.basename(request.imagePath),
      title: request.title,
      content: request.content,
      configId: request.configId,
      tags: request.tags || [],
      visible: true,
      locked: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: 'current-user',
      status: 'active',
    };

    annotations.push(annotation);
    await this.saveAnnotations(annotations);

    console.log(`✅ 创建标注: ${annotation.id}`);
    return annotation;
  }

  /**
   * 更新标注
   */
  async updateAnnotation(id: string, updates: Partial<UpdateAnnotationRequest>): Promise<TextAnnotation> {
    const annotations = await this.getAllAnnotations();
    const index = annotations.findIndex(a => a.id === id);

    if (index === -1) {
      throw new Error(`标注不存在: ${id}`);
    }

    const updatedAnnotation = {
      ...annotations[index],
      ...updates,
      updatedAt: new Date(),
    };

    annotations[index] = updatedAnnotation;
    await this.saveAnnotations(annotations);

    console.log(`✅ 更新标注: ${id}`);
    return updatedAnnotation;
  }

  /**
   * 删除标注
   */
  async deleteAnnotation(id: string): Promise<void> {
    const annotations = await this.getAllAnnotations();
    const index = annotations.findIndex(a => a.id === id);

    if (index === -1) {
      throw new Error(`标注不存在: ${id}`);
    }

    // 软删除 - 标记为已删除状态
    annotations[index].status = 'deleted';
    annotations[index].updatedAt = new Date();

    await this.saveAnnotations(annotations);

    console.log(`✅ 删除标注: ${id}`);
  }

  /**
   * 批量删除标注
   */
  async deleteAnnotations(ids: string[]): Promise<void> {
    const annotations = await this.getAllAnnotations();

    ids.forEach(id => {
      const index = annotations.findIndex(a => a.id === id);
      if (index !== -1) {
        annotations[index].status = 'deleted';
        annotations[index].updatedAt = new Date();
      }
    });

    await this.saveAnnotations(annotations);
    console.log(`✅ 批量删除标注: ${ids.length}个`);
  }

  /**
   * 保存标注数据
   */
  private async saveAnnotations(annotations: TextAnnotation[]): Promise<void> {
    await fs.writeFile(this.annotationsFile, JSON.stringify(annotations, null, 2), 'utf-8');
  }

  // ===== 配置数据操作 =====

  /**
   * 获取所有配置
   */
  async getAllConfigs(): Promise<AnnotationConfig[]> {
    try {
      const data = await fs.readFile(this.configsFile, 'utf-8');
      const configs = JSON.parse(data) as AnnotationConfig[];

      // 转换日期字符串为Date对象
      return configs.map(config => ({
        ...config,
        createdAt: new Date(config.createdAt),
        updatedAt: new Date(config.updatedAt),
      }));
    } catch (error) {
      console.error('读取配置数据失败:', error);
      return [];
    }
  }

  /**
   * 创建配置
   */
  async createConfig(request: CreateConfigRequest): Promise<AnnotationConfig> {
    const configs = await this.getAllConfigs();

    const config: AnnotationConfig = {
      id: this.generateId(),
      name: request.name,
      description: request.description,
      schema: request.schema,
      version: '1.0.0',
      isDefault: request.isDefault || false,
      enabled: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: 'current-user',
      tags: request.tags || [],
    };

    configs.push(config);
    await this.saveConfigs(configs);

    console.log(`✅ 创建配置: ${config.id}`);
    return config;
  }

  /**
   * 更新配置
   */
  async updateConfig(id: string, updates: Partial<CreateConfigRequest>): Promise<AnnotationConfig> {
    const configs = await this.getAllConfigs();
    const index = configs.findIndex(c => c.id === id);

    if (index === -1) {
      throw new Error(`配置不存在: ${id}`);
    }

    const updatedConfig = {
      ...configs[index],
      ...updates,
      updatedAt: new Date(),
    };

    configs[index] = updatedConfig;
    await this.saveConfigs(configs);

    console.log(`✅ 更新配置: ${id}`);
    return updatedConfig;
  }

  /**
   * 删除配置
   */
  async deleteConfig(id: string): Promise<void> {
    const configs = await this.getAllConfigs();
    const index = configs.findIndex(c => c.id === id);

    if (index === -1) {
      throw new Error(`配置不存在: ${id}`);
    }

    // 不能删除默认配置
    if (configs[index].isDefault) {
      throw new Error('不能删除默认配置');
    }

    configs.splice(index, 1);
    await this.saveConfigs(configs);

    console.log(`✅ 删除配置: ${id}`);
  }

  /**
   * 设置默认配置
   */
  async setDefaultConfig(id: string): Promise<void> {
    const configs = await this.getAllConfigs();

    configs.forEach(config => {
      config.isDefault = config.id === id;
    });

    await this.saveConfigs(configs);
    console.log(`✅ 设置默认配置: ${id}`);
  }

  /**
   * 保存配置数据
   */
  private async saveConfigs(configs: AnnotationConfig[]): Promise<void> {
    await fs.writeFile(this.configsFile, JSON.stringify(configs, null, 2), 'utf-8');
  }

  /**
   * 重置为默认配置
   */
  async resetConfigsToDefaults(): Promise<void> {
    const defaultConfigs = this.getDefaultConfigs();
    await this.saveConfigs(defaultConfigs);
    console.log('✅ 重置为默认配置');
  }

  /**
   * 获取默认配置模板
   */
  private getDefaultConfigs(): AnnotationConfig[] {
    return [
      {
        id: 'default-basic',
        name: '基础标注',
        description: '基础文本标注模板',
        schema: {
          type: 'object',
          title: '基础标注',
          properties: {
            title: {
              type: 'string',
              title: '标注标题',
              minLength: 1,
              default: '',
            },
            description: {
              type: 'string',
              title: '描述',
              format: 'textarea',
              default: '',
            },
            category: {
              type: 'string',
              title: '分类',
              enum: ['测量', '诊断', '治疗', '随访'],
              default: '诊断',
            },
            severity: {
              type: 'string',
              title: '严重程度',
              enum: ['轻微', '中等', '严重'],
              default: '中等',
            },
            notes: {
              type: 'string',
              title: '备注',
              format: 'textarea',
              default: '',
            },
          },
          required: ['title', 'category'],
        },
        version: '1.0.0',
        isDefault: true,
        enabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: 'system',
        tags: ['基础', '通用'],
      },
      {
        id: 'default-measurement',
        name: '测量标注',
        description: '包含测量值的标注模板',
        schema: {
          type: 'object',
          title: '测量标注',
          properties: {
            measurementType: {
              type: 'string',
              title: '测量类型',
              enum: ['长度', '面积', '角度', '体积'],
              default: '长度',
            },
            value: {
              type: 'number',
              title: '测量值',
              minimum: 0,
              default: 0,
            },
            unit: {
              type: 'string',
              title: '单位',
              enum: ['mm', 'cm', 'inch', 'pixel'],
              default: 'mm',
            },
            location: {
              type: 'string',
              title: '位置',
              default: '',
            },
            comments: {
              type: 'string',
              title: '测量备注',
              format: 'textarea',
              default: '',
            },
          },
          required: ['measurementType', 'value', 'unit'],
        },
        version: '1.0.0',
        isDefault: false,
        enabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: 'system',
        tags: ['测量', '数值'],
      },
    ];
  }

  // ===== 工具方法 =====

  /**
   * 生成唯一ID
   */
  private generateId(): string {
    return `annotation_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 导出标注数据
   */
  async exportAnnotations(format: 'json' | 'csv' = 'json'): Promise<string> {
    const annotations = await this.getAllAnnotations();

    if (format === 'csv') {
      // CSV格式导出
      const headers = ['ID', '标题', '图像路径', '分类', '标签', '创建时间', '状态'];
      const rows = annotations.map(a => [
        a.id,
        a.title,
        a.imageFileName,
        a.content.category || '',
        a.tags.join(';'),
        a.createdAt.toISOString(),
        a.status,
      ]);

      return [headers, ...rows].map(row => row.join(',')).join('\n');
    } else {
      // JSON格式导出
      return JSON.stringify(annotations, null, 2);
    }
  }

  /**
   * 导入标注数据
   */
  async importAnnotations(data: string, format: 'json' | 'csv' = 'json'): Promise<void> {
    if (format === 'csv') {
      // CSV导入逻辑（简化实现）
      throw new Error('CSV导入功能暂未实现');
    } else {
      // JSON导入
      const annotations = JSON.parse(data) as TextAnnotation[];

      // 验证数据格式
      for (const annotation of annotations) {
        if (!annotation.id || !annotation.title || !annotation.imagePath) {
          throw new Error('标注数据格式不正确');
        }
      }

      // 合并现有数据，避免ID冲突
      const existingAnnotations = await this.getAllAnnotations();
      const existingIds = new Set(existingAnnotations.map(a => a.id));

      annotations.forEach(annotation => {
        if (existingIds.has(annotation.id)) {
          annotation.id = this.generateId(); // 生成新ID
        }
      });

      const allAnnotations = [...existingAnnotations, ...annotations];
      await this.saveAnnotations(allAnnotations);

      console.log(`✅ 导入标注数据: ${annotations.length}个`);
    }
  }

  /**
   * 获取数据统计信息
   */
  async getStats(): Promise<{
    annotations: {
      total: number;
      active: number;
      deleted: number;
      byConfig: Record<string, number>;
    };
    configs: {
      total: number;
      enabled: number;
      disabled: number;
    };
  }> {
    const annotations = await this.getAllAnnotations();
    const configs = await this.getAllConfigs();

    const annotationStats = {
      total: annotations.length,
      active: annotations.filter(a => a.status === 'active').length,
      deleted: annotations.filter(a => a.status === 'deleted').length,
      byConfig: {} as Record<string, number>,
    };

    // 统计按配置分组的标注数量
    annotations.forEach(a => {
      annotationStats.byConfig[a.configId] = (annotationStats.byConfig[a.configId] || 0) + 1;
    });

    const configStats = {
      total: configs.length,
      enabled: configs.filter(c => c.enabled).length,
      disabled: configs.filter(c => !c.enabled).length,
    };

    return {
      annotations: annotationStats,
      configs: configStats,
    };
  }
}

// 导出单例实例
export const annotationService = new AnnotationService();
