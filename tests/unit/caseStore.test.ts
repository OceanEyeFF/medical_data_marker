import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCaseStore } from '../../src/renderer/stores/caseStore';

// 模拟 window.electronAPI
const mockElectronAPI = {
  ping: vi.fn(),
  getVersion: vi.fn(),
  scanDirectory: vi.fn(),
  getDicomFiles: vi.fn(),
  readDicomFile: vi.fn(),
  sortDicomFiles: vi.fn(),
  calculateImagePosition: vi.fn(),
  readAndSort: vi.fn(),
  selectDirectory: vi.fn(),
  getCurrentWorkDir: vi.fn(),
  setWorkDir: vi.fn(),
  selectDicomFile: vi.fn(),
  readLocalDicomFile: vi.fn(),
  readLocalDicomFiles: vi.fn(),
  wadoReadFile: vi.fn(),
  createAnnotation: vi.fn(),
  updateAnnotation: vi.fn(),
  deleteAnnotation: vi.fn(),
  getAllAnnotations: vi.fn(),
  getAnnotationsByImage: vi.fn(),
  deleteAnnotations: vi.fn(),
  createCaseAnnotation: vi.fn(),
  getCaseAnnotation: vi.fn(),
  updateCaseAnnotation: vi.fn(),
  deleteCaseAnnotation: vi.fn(),
  scanCases: vi.fn(),
  scanCasesWithOptions: vi.fn(),
  cancelScan: vi.fn(),
  searchCaseAnnotations: vi.fn(),
  batchUpdateCaseAnnotations: vi.fn(),
  exportCaseAnnotation: vi.fn(),
  exportCasesJSON: vi.fn(),
  importCasesJSON: vi.fn(),
  getCaseStats: vi.fn(),
  createBackup: vi.fn(),
  restoreBackup: vi.fn(),
  createConfig: vi.fn(),
  updateConfig: vi.fn(),
  deleteConfig: vi.fn(),
  getAllConfigs: vi.fn(),
  setDefaultConfig: vi.fn(),
  resetConfigsToDefaults: vi.fn(),
  exportAnnotations: vi.fn(),
  importAnnotations: vi.fn(),
  getAnnotationStats: vi.fn(),
  generateId: vi.fn(),
};

// 设置 window.electronAPI
Object.defineProperty(window, 'electronAPI', {
  value: mockElectronAPI,
  writable: true,
});

describe('caseStore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // 重置store状态
    useCaseStore.setState({
      cases: [],
      selectedCasePath: null,
      currentCaseAnnotation: null,
      isLoading: false,
      error: null,
    });
  });

  describe('loadCases', () => {
    it('应该正确加载病例列表', async () => {
      const mockCases = [
        {
          id: 'case_001',
          path: 'CT/case_001',
          modality: 'CT',
          imageCount: 10,
          hasAnnotation: false,
          lastModified: new Date(),
          images: ['image1.dcm', 'image2.dcm'],
        },
      ];

      mockElectronAPI.scanCases.mockResolvedValue(mockCases);

      const { result } = renderHook(() => useCaseStore());

      await act(async () => {
        await result.current.loadCases('/test/path');
      });

      expect(mockElectronAPI.scanCases).toHaveBeenCalledWith('/test/path');
      expect(result.current.cases).toEqual(mockCases);
      expect(result.current.isLoading).toBe(false);
    });

    it('应该在加载失败时设置错误', async () => {
      const errorMessage = '加载失败';
      mockElectronAPI.scanCases.mockRejectedValue(new Error(errorMessage));

      const { result } = renderHook(() => useCaseStore());

      await act(async () => {
        try {
          await result.current.loadCases('/test/path');
        } catch (error) {
          // 忽略错误
        }
      });

      expect(result.current.error).toBe(errorMessage);
      expect(result.current.isLoading).toBe(false);
    });
  });

  describe('createCaseAnnotation', () => {
    it('应该正确创建病例标注', async () => {
      const mockAnnotation = {
        id: 'case_001',
        path: 'CT/case_001',
        findings: '测试征象描述',
        diagnosis: '测试诊断结论',
        extra_info: ['标签1', '标签2'],
        high_value_images: ['image1.dcm'],
        content: { severity: 'mild' },
        createdAt: new Date(),
        updatedAt: new Date(),
        annotatedBy: 'test-user',
      };

      mockElectronAPI.createCaseAnnotation.mockResolvedValue(mockAnnotation);

      const { result } = renderHook(() => useCaseStore());

      const request = {
        path: 'CT/case_001',
        findings: '测试征象描述',
        diagnosis: '测试诊断结论',
        extra_info: ['标签1', '标签2'],
        high_value_images: ['image1.dcm'],
        content: { severity: 'mild' },
        annotatedBy: 'test-user',
      };

      await act(async () => {
        await result.current.createCaseAnnotation(request);
      });

      expect(mockElectronAPI.createCaseAnnotation).toHaveBeenCalledWith('CT/case_001', request);
      expect(result.current.currentCaseAnnotation).toEqual(mockAnnotation);
    });
  });

  describe('updateCaseAnnotation', () => {
    it('应该正确更新病例标注', async () => {
      const mockUpdatedAnnotation = {
        id: 'case_001',
        path: 'CT/case_001',
        findings: '更新的征象描述',
        diagnosis: '更新的诊断结论',
        extra_info: ['标签1'],
        high_value_images: ['image1.dcm'],
        content: { severity: 'moderate' },
        createdAt: new Date(),
        updatedAt: new Date(),
        annotatedBy: 'test-user',
      };

      mockElectronAPI.updateCaseAnnotation.mockResolvedValue(mockUpdatedAnnotation);

      const { result } = renderHook(() => useCaseStore());

      const updates = {
        findings: '更新的征象描述',
        diagnosis: '更新的诊断结论',
      };

      await act(async () => {
        await result.current.updateCaseAnnotation('CT/case_001', updates);
      });

      expect(mockElectronAPI.updateCaseAnnotation).toHaveBeenCalledWith('CT/case_001', updates);
      expect(result.current.currentCaseAnnotation).toEqual(mockUpdatedAnnotation);
    });
  });

  describe('deleteCaseAnnotation', () => {
    it('应该正确删除病例标注', async () => {
      mockElectronAPI.deleteCaseAnnotation.mockResolvedValue(undefined);

      const { result } = renderHook(() => useCaseStore());

      // 设置初始状态
      act(() => {
        useCaseStore.setState({
          selectedCasePath: 'CT/case_001',
          currentCaseAnnotation: {
            id: 'case_001',
            path: 'CT/case_001',
            findings: '测试征象',
            diagnosis: '测试诊断',
            extra_info: [],
            high_value_images: [],
            content: {},
            createdAt: new Date(),
            updatedAt: new Date(),
            annotatedBy: 'test-user',
          },
          cases: [
            {
              id: 'case_001',
              path: 'CT/case_001',
              modality: 'CT',
              imageCount: 10,
              hasAnnotation: true,
              lastModified: new Date(),
              images: [],
            },
          ],
        });
      });

      await act(async () => {
        await result.current.deleteCaseAnnotation('CT/case_001');
      });

      expect(mockElectronAPI.deleteCaseAnnotation).toHaveBeenCalledWith('CT/case_001');
      expect(result.current.currentCaseAnnotation).toBeNull();
    });
  });

  describe('exportCaseAnnotation', () => {
    it('应该正确导出病例标注', async () => {
      const mockJsonData = JSON.stringify({
        version: '2.0.0',
        exportedAt: new Date().toISOString(),
        casePath: 'CT/case_001',
        annotation: {},
      }, null, 2);

      mockElectronAPI.exportCaseAnnotation.mockResolvedValue(mockJsonData);

      const { result } = renderHook(() => useCaseStore());

      await act(async () => {
        const jsonData = await result.current.exportCaseAnnotation('CT/case_001');
        expect(jsonData).toBe(mockJsonData);
      });

      expect(mockElectronAPI.exportCaseAnnotation).toHaveBeenCalledWith('CT/case_001');
    });
  });

  describe('importCasesJSON', () => {
    it('应该正确导入病例标注', async () => {
      const mockJsonData = JSON.stringify({
        version: '2.0.0',
        cases: [
          {
            casePath: 'CT/case_001',
            annotation: {
              id: 'case_001',
              findings: '测试征象',
              diagnosis: '测试诊断',
              extra_info: [],
              high_value_images: [],
              content: {},
              annotatedBy: 'test-user',
            },
          },
        ],
      });

      const mockResult = { imported: 1, skipped: 0 };
      mockElectronAPI.importCasesJSON.mockResolvedValue(mockResult);

      const { result } = renderHook(() => useCaseStore());

      await act(async () => {
        const importResult = await result.current.importCasesJSON(mockJsonData);
        expect(importResult).toEqual(mockResult);
      });

      expect(mockElectronAPI.importCasesJSON).toHaveBeenCalledWith(mockJsonData, undefined);
    });
  });

  describe('getCaseStats', () => {
    it('应该正确获取统计信息', async () => {
      const mockStats = {
        totalCases: 10,
        annotatedCases: 5,
        annotationRate: 0.5,
        byModality: { CT: { total: 10, annotated: 5 } },
        byFindings: [{ keyword: '结节', count: 3 }],
        byDiagnosis: [{ keyword: '良性', count: 2 }],
        timeRange: { earliest: new Date(), latest: new Date() },
        byAnnotator: [{ annotator: 'test-user', count: 5 }],
      };

      mockElectronAPI.getCaseStats.mockResolvedValue(mockStats);

      const { result } = renderHook(() => useCaseStore());

      await act(async () => {
        const stats = await result.current.getCaseStats();
        expect(stats).toEqual(mockStats);
      });

      expect(mockElectronAPI.getCaseStats).toHaveBeenCalledWith(undefined);
    });
  });

  describe('createBackup', () => {
    it('应该正确创建备份', async () => {
      const mockBackupFile = '/home/user/.medical-data-marker/backups/backup-2025-12-08.json';
      mockElectronAPI.createBackup.mockResolvedValue(mockBackupFile);

      const { result } = renderHook(() => useCaseStore());

      await act(async () => {
        const backupFile = await result.current.createBackup();
        expect(backupFile).toBe(mockBackupFile);
      });

      expect(mockElectronAPI.createBackup).toHaveBeenCalledWith(undefined);
    });
  });

  describe('restoreBackup', () => {
    it('应该正确恢复备份', async () => {
      const mockBackupFile = '/home/user/.medical-data-marker/backups/backup-2025-12-08.json';
      const mockResult = { restored: 5, skipped: 0 };
      mockElectronAPI.restoreBackup.mockResolvedValue(mockResult);

      const { result } = renderHook(() => useCaseStore());

      await act(async () => {
        const restoreResult = await result.current.restoreBackup(mockBackupFile);
        expect(restoreResult).toEqual(mockResult);
      });

      expect(mockElectronAPI.restoreBackup).toHaveBeenCalledWith(mockBackupFile, undefined);
    });
  });

  describe('clearError', () => {
    it('应该清除错误信息', () => {
      const { result } = renderHook(() => useCaseStore());

      // 设置错误
      act(() => {
        useCaseStore.setState({ error: '测试错误' });
      });

      expect(result.current.error).toBe('测试错误');

      // 清除错误
      act(() => {
        result.current.clearError();
      });

      expect(result.current.error).toBeNull();
    });
  });
});
