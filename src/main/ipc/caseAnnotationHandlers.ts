/**
 * 病例标注功能IPC处理器
 * 处理病例级标注相关的IPC通信
 */

import { ipcMain } from 'electron';
import { caseAnnotationService } from '../services/caseAnnotationService.js';
import type {
  PatientCaseAnnotation,
  CreateCaseAnnotationRequest,
  UpdateCaseAnnotationRequest,
  CaseAnnotationQueryParams,
} from '../../types/textAnnotation';

/**
 * 注册病例标注相关的IPC处理器
 */
export function registerCaseAnnotationHandlers(): void {
  // ===== 病例标注CRUD操作 =====

  /**
   * 创建病例标注
   */
  ipcMain.handle('case:createAnnotation', async (_event, casePath: string, request: CreateCaseAnnotationRequest) => {
    try {
      const annotation = await caseAnnotationService.createCaseAnnotation(casePath, request);
      return { success: true, data: annotation };
    } catch (error) {
      console.error('创建病例标注失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '创建病例标注失败',
      };
    }
  });

  /**
   * 获取病例标注
   */
  ipcMain.handle('case:getAnnotation', async (_event, casePath: string) => {
    try {
      const annotation = await caseAnnotationService.getCaseAnnotation(casePath);
      return { success: true, data: annotation };
    } catch (error) {
      console.error('获取病例标注失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '获取病例标注失败',
      };
    }
  });

  /**
   * 获取病例标注（包含转换元数据）
   * 用于前端显示转换状态提示
   */
  ipcMain.handle('case:getAnnotationWithMeta', async (_event, casePath: string) => {
    try {
      const result = await caseAnnotationService.getCaseAnnotationWithMeta(casePath);
      return { success: true, data: result };
    } catch (error) {
      console.error('获取病例标注失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '获取病例标注失败',
      };
    }
  });

  /**
   * 更新病例标注
   */
  ipcMain.handle('case:updateAnnotation', async (_event, casePath: string, updates: Partial<UpdateCaseAnnotationRequest>) => {
    try {
      const annotation = await caseAnnotationService.updateCaseAnnotation(casePath, updates);
      return { success: true, data: annotation };
    } catch (error) {
      console.error('更新病例标注失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '更新病例标注失败',
      };
    }
  });

  /**
   * 删除病例标注
   */
  ipcMain.handle('case:deleteAnnotation', async (_event, casePath: string) => {
    try {
      await caseAnnotationService.deleteCaseAnnotation(casePath);
      return { success: true };
    } catch (error) {
      console.error('删除病例标注失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '删除病例标注失败',
      };
    }
  });

  // ===== 病例管理操作 =====

  /**
   * 扫描病例列表（基础版本）
   */
  ipcMain.handle('case:scanCases', async (_event, rootPath: string) => {
    try {
      const cases = await caseAnnotationService.scanCases(rootPath);
      return { success: true, data: cases };
    } catch (error) {
      console.error('扫描病例列表失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '扫描病例列表失败',
      };
    }
  });

  /**
   * 扫描病例列表（增强版本，支持过滤、排序、分页）
   */
  ipcMain.handle('case:scanCasesWithOptions', async (_event, rootPath: string, options: any) => {
    try {
      const result = await caseAnnotationService.scanCasesWithOptions(rootPath, options);
      return { success: true, data: result };
    } catch (error) {
      console.error('扫描病例列表失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '扫描病例列表失败',
      };
    }
  });

  /**
   * 取消扫描
   */
  ipcMain.handle('case:cancelScan', async () => {
    try {
      caseAnnotationService.cancelScan();
      return { success: true };
    } catch (error) {
      console.error('取消扫描失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '取消扫描失败',
      };
    }
  });

  /**
   * 搜索病例标注
   */
  ipcMain.handle('case:searchAnnotations', async (_event, query: CaseAnnotationQueryParams) => {
    try {
      const annotations = await caseAnnotationService.searchCaseAnnotations(query);
      return { success: true, data: annotations };
    } catch (error) {
      console.error('搜索病例标注失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '搜索病例标注失败',
      };
    }
  });

  /**
   * 批量更新病例标注
   */
  ipcMain.handle('case:batchUpdate', async (_event, casePaths: string[], updates: Partial<PatientCaseAnnotation>) => {
    try {
      await caseAnnotationService.batchUpdateCaseAnnotations(casePaths, updates);
      return { success: true };
    } catch (error) {
      console.error('批量更新病例标注失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '批量更新病例标注失败',
      };
    }
  });

  /**
   * 导出单个病例标注
   */
  ipcMain.handle('case:exportCase', async (_event, casePath: string) => {
    try {
      const jsonData = await caseAnnotationService.exportCaseAnnotation(casePath);
      return { success: true, data: jsonData };
    } catch (error) {
      console.error('导出病例标注失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '导出病例标注失败',
      };
    }
  });

  /**
   * 批量导出病例标注
   */
  ipcMain.handle('case:exportCases', async (_event, casePaths?: string[], query?: CaseAnnotationQueryParams) => {
    try {
      const jsonData = await caseAnnotationService.exportCasesJSON(casePaths, query);
      return { success: true, data: jsonData };
    } catch (error) {
      console.error('批量导出病例标注失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '批量导出失败',
      };
    }
  });

  /**
   * 导入病例标注
   */
  ipcMain.handle('case:importCases', async (_event, jsonData: string, rootPath?: string) => {
    try {
      const result = await caseAnnotationService.importCasesJSON(jsonData, rootPath);
      return { success: true, data: result };
    } catch (error) {
      console.error('导入病例标注失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '导入失败',
      };
    }
  });

  /**
   * 获取统计信息
   */
  ipcMain.handle('case:getStats', async (_event, rootPath?: string) => {
    try {
      const stats = await caseAnnotationService.getStats(rootPath);
      return { success: true, data: stats };
    } catch (error) {
      console.error('获取统计信息失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '获取统计信息失败',
      };
    }
  });

  /**
   * 创建备份
   */
  ipcMain.handle('case:createBackup', async (_event, rootPath?: string) => {
    try {
      const backupFile = await caseAnnotationService.createBackup(rootPath);
      return { success: true, data: backupFile };
    } catch (error) {
      console.error('创建备份失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '创建备份失败',
      };
    }
  });

  /**
   * 从备份恢复
   */
  ipcMain.handle('case:restoreBackup', async (_event, backupFile: string, rootPath?: string) => {
    try {
      const result = await caseAnnotationService.restoreFromBackup(backupFile, rootPath);
      return { success: true, data: result };
    } catch (error) {
      console.error('恢复备份失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '恢复备份失败',
      };
    }
  });

  console.log('✅ 病例标注IPC处理器注册完成');
}
