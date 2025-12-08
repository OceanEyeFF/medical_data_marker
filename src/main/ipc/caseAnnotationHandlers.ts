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
   * 扫描病例列表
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

  console.log('✅ 病例标注IPC处理器注册完成');
}
