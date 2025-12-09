import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CaseAnnotationService } from '../../src/main/services/caseAnnotationService';
import * as fs from 'fs/promises';
import * as path from 'path';

// 模拟fs模块
vi.mock('fs/promises', async () => {
  const actual = await vi.importActual<typeof import('fs/promises')>('fs/promises');
  return {
    ...actual,
    readFile: vi.fn(),
    writeFile: vi.fn(),
    unlink: vi.fn(),
    rename: vi.fn(),
    readdir: vi.fn(),
    stat: vi.fn(),
    access: vi.fn(),
    mkdir: vi.fn(),
  };
});

describe('CaseAnnotationService', () => {
  let service: CaseAnnotationService;
  const testCasePath = '/test/CT/case_001';
  const testAnnotationFile = path.join(testCasePath, 'annotation.json');

  beforeEach(() => {
    vi.clearAllMocks();
    service = new CaseAnnotationService();
  });

  describe('createCaseAnnotation', () => {
    it('应该正确创建病例标注', async () => {
      const mockWriteFile = vi.mocked(fs.writeFile);
      const mockRename = vi.mocked(fs.rename);

      // 模拟文件系统操作
      mockWriteFile.mockResolvedValue(undefined);
      mockRename.mockResolvedValue(undefined);

      const request = {
        path: testCasePath,
        findings: '右肺上叶可见一类圆形结节影',
        diagnosis: '右肺上叶良性结节可能性大',
        extra_info: ['结节', '直径8mm'],
        high_value_images: ['image1.dcm'],
        content: { severity: 'mild' },
        annotatedBy: 'test-user',
      };

      const result = await service.createCaseAnnotation(testCasePath, request);

      expect(result.id).toBe('case_001');
      expect(result.findings).toBe(request.findings);
      expect(result.diagnosis).toBe(request.diagnosis);
      expect(mockWriteFile).toHaveBeenCalled();
      expect(mockRename).toHaveBeenCalled();
    });

    it('应该在创建失败时抛出错误', async () => {
      const mockWriteFile = vi.mocked(fs.writeFile);
      mockWriteFile.mockRejectedValue(new Error('写入失败'));

      const request = {
        path: testCasePath,
        findings: '测试征象',
        diagnosis: '测试诊断',
        extra_info: [],
        high_value_images: [],
        content: {},
        annotatedBy: 'test-user',
      };

      await expect(service.createCaseAnnotation(testCasePath, request)).rejects.toThrow('创建病例标注失败');
    });
  });

  describe('getCaseAnnotation', () => {
    it('应该正确读取病例标注', async () => {
      const mockReadFile = vi.mocked(fs.readFile);
      const mockAnnotation = {
        id: 'case_001',
        path: testCasePath,
        findings: '测试征象',
        diagnosis: '测试诊断',
        extra_info: ['标签1'],
        high_value_images: ['image1.dcm'],
        content: { severity: 'mild' },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        annotatedBy: 'test-user',
      };

      mockReadFile.mockResolvedValue(JSON.stringify(mockAnnotation));

      const result = await service.getCaseAnnotation(testCasePath);

      expect(result).toBeDefined();
      expect(result?.id).toBe('case_001');
      expect(result?.findings).toBe('测试征象');
      expect(result?.createdAt).toBeInstanceOf(Date);
      expect(result?.updatedAt).toBeInstanceOf(Date);
    });

    it('应该在文件不存在时返回null', async () => {
      const mockReadFile = vi.mocked(fs.readFile);
      mockReadFile.mockRejectedValue(new Error('文件不存在'));

      const result = await service.getCaseAnnotation(testCasePath);

      expect(result).toBeNull();
    });
  });

  describe('updateCaseAnnotation', () => {
    it('应该正确更新病例标注', async () => {
      const mockGet = vi.spyOn(service, 'getCaseAnnotation');
      const mockWriteFile = vi.mocked(fs.writeFile);
      const mockRename = vi.mocked(fs.rename);

      mockGet.mockResolvedValue({
        id: 'case_001',
        path: testCasePath,
        findings: '原始征象',
        diagnosis: '原始诊断',
        extra_info: [],
        high_value_images: [],
        content: {},
        createdAt: new Date(),
        updatedAt: new Date(),
        annotatedBy: 'test-user',
      });

      const updates = {
        findings: '更新的征象',
        diagnosis: '更新的诊断',
      };

      const result = await service.updateCaseAnnotation(testCasePath, updates);

      expect(result.findings).toBe('更新的征象');
      expect(result.diagnosis).toBe('更新的诊断');
      expect(result.updatedAt).toBeInstanceOf(Date);
    });

    it('应该在病例不存在时抛出错误', async () => {
      const mockGet = vi.spyOn(service, 'getCaseAnnotation');
      mockGet.mockResolvedValue(null);

      await expect(
        service.updateCaseAnnotation(testCasePath, { findings: '测试' })
      ).rejects.toThrow('病例标注不存在');
    });
  });

  describe('deleteCaseAnnotation', () => {
    it('应该正确删除病例标注', async () => {
      const mockUnlink = vi.mocked(fs.unlink);

      await service.deleteCaseAnnotation(testCasePath);

      expect(mockUnlink).toHaveBeenCalledWith(testAnnotationFile);
    });

    it('应该在文件不存在时静默处理', async () => {
      const mockUnlink = vi.mocked(fs.unlink);
      mockUnlink.mockRejectedValue(new Error('文件不存在'));

      // 不应该抛出错误
      await expect(service.deleteCaseAnnotation(testCasePath)).resolves.not.toThrow();
    });
  });

  describe('scanCases', () => {
    it('应该正确扫描病例', async () => {
      const mockReaddir = vi.mocked(fs.readdir);
      const mockAccess = vi.mocked(fs.access);

      // 模拟目录结构
      mockReaddir
        .mockResolvedValueOnce([
          { isDirectory: () => true, name: 'CT' },
          { isDirectory: () => true, name: 'MR' },
        ] as any)
        .mockResolvedValueOnce([
          { isDirectory: () => true, name: 'case_001' },
          { isDirectory: () => true, name: 'case_002' },
        ] as any)
        .mockResolvedValueOnce([
          { isDirectory: () => true, name: 'case_001' },
          { isDirectory: () => true, name: 'case_002' },
        ] as any)
        .mockResolvedValue([]);

      // 模拟文件访问
      mockAccess.mockResolvedValue(undefined);

      const cases = await service.scanCases('/test');

      expect(cases.length).toBe(2);
      expect(cases[0].id).toBe('case_001');
      expect(cases[0].modality).toBe('CT');
    });
  });

  describe('exportCaseAnnotation', () => {
    it('应该正确导出单个病例', async () => {
      const mockGet = vi.spyOn(service, 'getCaseAnnotation');
      mockGet.mockResolvedValue({
        id: 'case_001',
        path: testCasePath,
        findings: '测试征象',
        diagnosis: '测试诊断',
        extra_info: [],
        high_value_images: [],
        content: {},
        createdAt: new Date(),
        updatedAt: new Date(),
        annotatedBy: 'test-user',
      });

      const result = await service.exportCaseAnnotation(testCasePath);
      const exportData = JSON.parse(result);

      expect(exportData.version).toBe('2.0.0');
      expect(exportData.annotation).toBeDefined();
      expect(exportData.annotation.id).toBe('case_001');
    });

    it('应该在病例不存在时抛出错误', async () => {
      const mockGet = vi.spyOn(service, 'getCaseAnnotation');
      mockGet.mockResolvedValue(null);

      await expect(service.exportCaseAnnotation(testCasePath)).rejects.toThrow('病例标注不存在');
    });
  });

  describe('importCasesJSON', () => {
    it('应该正确导入病例标注', async () => {
      const mockParse = vi.fn(() => ({
        version: '2.0.0',
        cases: [
          {
            casePath: testCasePath,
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
      }));

      const mockCreate = vi.spyOn(service, 'createCaseAnnotation');
      const mockPathExists = vi.fn().mockResolvedValue(true);

      // 替换getRootPath方法
      vi.spyOn(service as any, 'getRootPath').mockResolvedValue('/test');
      vi.spyOn(service as any, 'fileSystemService', 'get').mockValue({ pathExists: mockPathExists });

      const jsonData = JSON.stringify({
        version: '2.0.0',
        cases: [],
      });

      // 模拟JSON.parse
      (global as any).JSON = { parse: mockParse };

      await service.importCasesJSON(jsonData);

      expect(mockCreate).toHaveBeenCalled();
    });
  });

  describe('getStats', () => {
    it('应该正确获取统计信息', async () => {
      const mockScan = vi.spyOn(service, 'scanCases');
      const mockSearch = vi.spyOn(service, 'searchCaseAnnotations');

      mockScan.mockResolvedValue([
        {
          id: 'case_001',
          path: testCasePath,
          modality: 'CT',
          imageCount: 10,
          hasAnnotation: true,
          lastModified: new Date(),
          images: [],
        },
        {
          id: 'case_002',
          path: '/test/MR/case_002',
          modality: 'MR',
          imageCount: 20,
          hasAnnotation: false,
          lastModified: new Date(),
          images: [],
        },
      ]);

      mockSearch.mockResolvedValue([
        {
          id: 'case_001',
          path: testCasePath,
          findings: '右肺结节',
          diagnosis: '良性病变',
          extra_info: ['结节'],
          high_value_images: [],
          content: {},
          createdAt: new Date(),
          updatedAt: new Date(),
          annotatedBy: '医生A',
        },
      ]);

      const stats = await service.getStats();

      expect(stats.totalCases).toBe(2);
      expect(stats.annotatedCases).toBe(1);
      expect(stats.annotationRate).toBe(0.5);
      expect(stats.byModality.CT).toEqual({ total: 1, annotated: 1 });
      expect(stats.byModality.MR).toEqual({ total: 1, annotated: 0 });
      expect(Array.isArray(stats.byFindings)).toBe(true);
      expect(Array.isArray(stats.byDiagnosis)).toBe(true);
    });
  });

  describe('createBackup', () => {
    it('应该正确创建备份', async () => {
      const mockExport = vi.spyOn(service, 'exportCasesJSON');
      const mockWriteFile = vi.mocked(fs.writeFile);
      const mockMkdir = vi.mocked(fs.mkdir);

      mockExport.mockResolvedValue(JSON.stringify({ cases: [] }));

      const result = await service.createBackup();

      expect(result).toContain('backup-');
      expect(mockMkdir).toHaveBeenCalled();
      expect(mockWriteFile).toHaveBeenCalled();
    });
  });

  describe('restoreFromBackup', () => {
    it('应该正确从备份恢复', async () => {
      const mockReadFile = vi.mocked(fs.readFile);
      const mockImport = vi.spyOn(service, 'importCasesJSON');

      mockReadFile.mockResolvedValue(JSON.stringify({ cases: [] }));
      mockImport.mockResolvedValue({ imported: 1, skipped: 0 });

      const result = await service.restoreFromBackup('/test/backup.json');

      expect(result.imported).toBe(1);
      expect(result.skipped).toBe(0);
    });
  });

  describe('validateCaseAnnotation', () => {
    it('应该验证有效的标注数据', () => {
      const validAnnotation = {
        id: 'case_001',
        findings: '这是一个有效的征象描述，超过了10个字符',
        diagnosis: '这是一个有效的诊断结论，超过了10个字符',
        extra_info: ['标签1', '标签2'],
        high_value_images: ['image1.dcm'],
      };

      // 不应该抛出错误
      expect(() => {
        (service as any).validateCaseAnnotation(validAnnotation);
      }).not.toThrow();
    });

    it('应该在缺少必填字段时抛出错误', () => {
      const invalidAnnotation = {
        id: 'case_001',
        findings: '测试',
      };

      expect(() => {
        (service as any).validateCaseAnnotation(invalidAnnotation);
      }).toThrow('病例标注缺少必填字段');
    });

    it('应该在征象描述过短时抛出错误', () => {
      const invalidAnnotation = {
        id: 'case_001',
        findings: '短',
        diagnosis: '这是一个有效的诊断结论，超过了10个字符',
      };

      expect(() => {
        (service as any).validateCaseAnnotation(invalidAnnotation);
      }).toThrow('征象描述至少10个字符');
    });
  });
});
