/**
 * 标注功能IPC处理器
 * 处理标注相关的IPC通信
 */

import { ipcMain } from 'electron';
import { annotationService } from '../services/annotationService.js';
import type {
  TextAnnotation,
  AnnotationConfig,
  CreateAnnotationRequest,
  UpdateAnnotationRequest,
  CreateConfigRequest,
} from '../../types/textAnnotation';

/**
 * 注册标注相关的IPC处理器
 */
export function registerAnnotationHandlers(): void {
  // ===== 标注数据操作 =====

  /**
   * 获取所有标注
   */
  ipcMain.handle('annotation:getAll', async () => {
    try {
      const annotations = await annotationService.getAllAnnotations();
      return { success: true, data: annotations };
    } catch (error) {
      console.error('获取标注列表失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '获取标注列表失败',
      };
    }
  });

  /**
   * 根据图像路径获取标注
   */
  ipcMain.handle('annotation:getByImage', async (_event, imagePath: string) => {
    try {
      const annotations = await annotationService.getAnnotationsByImage(imagePath);
      return { success: true, data: annotations };
    } catch (error) {
      console.error('获取图像标注失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '获取图像标注失败',
      };
    }
  });

  /**
   * 创建标注
   */
  ipcMain.handle('annotation:create', async (_event, request: CreateAnnotationRequest) => {
    try {
      const annotation = await annotationService.createAnnotation(request);
      return { success: true, data: annotation };
    } catch (error) {
      console.error('创建标注失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '创建标注失败',
      };
    }
  });

  /**
   * 更新标注
   */
  ipcMain.handle('annotation:update', async (_event, id: string, updates: Partial<UpdateAnnotationRequest>) => {
    try {
      const annotation = await annotationService.updateAnnotation(id, updates);
      return { success: true, data: annotation };
    } catch (error) {
      console.error('更新标注失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '更新标注失败',
      };
    }
  });

  /**
   * 删除标注
   */
  ipcMain.handle('annotation:delete', async (_event, id: string) => {
    try {
      await annotationService.deleteAnnotation(id);
      return { success: true };
    } catch (error) {
      console.error('删除标注失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '删除标注失败',
      };
    }
  });

  /**
   * 批量删除标注
   */
  ipcMain.handle('annotation:deleteBatch', async (_event, ids: string[]) => {
    try {
      await annotationService.deleteAnnotations(ids);
      return { success: true };
    } catch (error) {
      console.error('批量删除标注失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '批量删除标注失败',
      };
    }
  });

  // ===== 配置数据操作 =====

  /**
   * 获取所有配置
   */
  ipcMain.handle('config:getAll', async () => {
    try {
      const configs = await annotationService.getAllConfigs();
      return { success: true, data: configs };
    } catch (error) {
      console.error('获取配置列表失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '获取配置列表失败',
      };
    }
  });

  /**
   * 创建配置
   */
  ipcMain.handle('config:create', async (_event, request: CreateConfigRequest) => {
    try {
      const config = await annotationService.createConfig(request);
      return { success: true, data: config };
    } catch (error) {
      console.error('创建配置失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '创建配置失败',
      };
    }
  });

  /**
   * 更新配置
   */
  ipcMain.handle('config:update', async (_event, id: string, updates: Partial<CreateConfigRequest>) => {
    try {
      const config = await annotationService.updateConfig(id, updates);
      return { success: true, data: config };
    } catch (error) {
      console.error('更新配置失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '更新配置失败',
      };
    }
  });

  /**
   * 删除配置
   */
  ipcMain.handle('config:delete', async (_event, id: string) => {
    try {
      await annotationService.deleteConfig(id);
      return { success: true };
    } catch (error) {
      console.error('删除配置失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '删除配置失败',
      };
    }
  });

  /**
   * 设置默认配置
   */
  ipcMain.handle('config:setDefault', async (_event, id: string) => {
    try {
      await annotationService.setDefaultConfig(id);
      return { success: true };
    } catch (error) {
      console.error('设置默认配置失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '设置默认配置失败',
      };
    }
  });

  /**
   * 重置为默认配置
   */
  ipcMain.handle('config:resetDefaults', async () => {
    try {
      await annotationService.resetConfigsToDefaults();
      return { success: true };
    } catch (error) {
      console.error('重置默认配置失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '重置默认配置失败',
      };
    }
  });

  // ===== 导入导出 =====

  /**
   * 导出标注数据
   */
  ipcMain.handle('annotation:export', async (_event, format: 'json' | 'csv' = 'json') => {
    try {
      const data = await annotationService.exportAnnotations(format);
      return { success: true, data };
    } catch (error) {
      console.error('导出标注数据失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '导出标注数据失败',
      };
    }
  });

  /**
   * 导入标注数据
   */
  ipcMain.handle('annotation:import', async (_event, data: string, format: 'json' | 'csv' = 'json') => {
    try {
      await annotationService.importAnnotations(data, format);
      return { success: true };
    } catch (error) {
      console.error('导入标注数据失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '导入标注数据失败',
      };
    }
  });

  // ===== 统计信息 =====

  /**
   * 获取数据统计信息
   */
  ipcMain.handle('annotation:getStats', async () => {
    try {
      const stats = await annotationService.getStats();
      return { success: true, data: stats };
    } catch (error) {
      console.error('获取统计信息失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '获取统计信息失败',
      };
    }
  });

  console.log('✅ 标注IPC处理器注册完成');
}
