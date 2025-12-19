/**
 * JSON格式兼容性服务单元测试
 * 测试格式检测、转换、备份恢复等核心功能
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { JsonCompatibilityService, ConversionError } from '../../src/main/services/jsonCompatibilityService';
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
    readdir: vi.fn(),
    stat: vi.fn(),
    access: vi.fn(),
    mkdir: vi.fn(),
  };
});

describe('JsonCompatibilityService', () => {
  let service: JsonCompatibilityService;
  const testCasePath = '/test/CT/case_001';
  const testAnnotationFile = path.join(testCasePath, 'annotation.json');

  beforeEach(() => {
    vi.clearAllMocks();
    service = new JsonCompatibilityService();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // =============================================================================
  // detectJsonFormat 测试
  // =============================================================================
  describe('detectJsonFormat', () => {
    describe('标准格式检测', () => {
      it('应该正确识别完整的标准格式', () => {
        const standardData = {
          id: 'case_001',
          path: testCasePath,
          findings: '右肺上叶可见结节',
          diagnosis: '良性结节可能性大',
          extra_info: ['结节'],
          high_value_images: ['image1.dcm'],
          content: {},
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          annotatedBy: 'doctor_a'
        };

        const result = service.detectJsonFormat(standardData);

        expect(result.format).toBe('standard');
        expect(result.missingFields).toHaveLength(0);
        expect(result.confidence).toBe(1);
      });

      it('应该识别带有额外字段的标准格式', () => {
        const dataWithExtra = {
          id: 'case_001',
          path: testCasePath,
          findings: '测试征象',
          diagnosis: '测试诊断',
          extra_info: [],
          high_value_images: [],
          content: {},
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          annotatedBy: 'doctor',
          customField: '自定义字段',
          anotherField: 123
        };

        const result = service.detectJsonFormat(dataWithExtra);

        expect(result.format).toBe('standard');
        expect(result.extraFields).toContain('customField');
        expect(result.extraFields).toContain('anotherField');
      });
    });

    describe('简化格式检测', () => {
      it('应该正确识别只有findings和diagnosis的简化格式', () => {
        const minimalData = {
          findings: '右肺上叶可见一类圆形结节影',
          diagnosis: '右肺上叶良性结节可能性大'
        };

        const result = service.detectJsonFormat(minimalData);

        expect(result.format).toBe('minimal');
        expect(result.missingFields).toContain('id');
        expect(result.missingFields).toContain('path');
        expect(result.missingFields).toContain('extra_info');
        expect(result.confidence).toBeGreaterThan(0.5);
        expect(result.confidence).toBeLessThan(1);
      });

      it('应该识别带有部分标准字段的简化格式', () => {
        const partialData = {
          findings: '测试征象',
          diagnosis: '测试诊断',
          extra_info: ['标签1', '标签2']
        };

        const result = service.detectJsonFormat(partialData);

        expect(result.format).toBe('minimal');
        expect(result.missingFields).not.toContain('extra_info');
        expect(result.missingFields).toContain('id');
      });
    });

    describe('无效格式检测', () => {
      it('应该识别缺少findings的无效格式', () => {
        const invalidData = {
          diagnosis: '测试诊断'
        };

        const result = service.detectJsonFormat(invalidData);

        expect(result.format).toBe('invalid');
        expect(result.confidence).toBe(0);
      });

      it('应该识别缺少diagnosis的无效格式', () => {
        const invalidData = {
          findings: '测试征象'
        };

        const result = service.detectJsonFormat(invalidData);

        expect(result.format).toBe('invalid');
      });

      it('应该识别空对象为无效格式', () => {
        const result = service.detectJsonFormat({});

        expect(result.format).toBe('invalid');
        expect(result.confidence).toBe(0);
      });

      it('应该识别null为无效格式', () => {
        const result = service.detectJsonFormat(null);

        expect(result.format).toBe('invalid');
      });

      it('应该识别数组为无效格式', () => {
        const result = service.detectJsonFormat([]);

        expect(result.format).toBe('invalid');
      });

      it('应该识别非对象为无效格式', () => {
        const result = service.detectJsonFormat('string');

        expect(result.format).toBe('invalid');
      });
    });

    describe('极端情况', () => {
      it('应该处理空字符串的findings/diagnosis', () => {
        const emptyStringData = {
          findings: '',
          diagnosis: ''
        };

        const result = service.detectJsonFormat(emptyStringData);
        // 字段存在但为空，仍算作minimal格式
        expect(result.format).toBe('minimal');
      });

      it('应该处理超大JSON数据', () => {
        const largeData = {
          findings: 'A'.repeat(100000),
          diagnosis: 'B'.repeat(100000),
          extra_info: Array(1000).fill('tag'),
        };

        const result = service.detectJsonFormat(largeData);

        expect(result.format).toBe('minimal');
      });

      it('应该处理含有特殊字符的数据', () => {
        const specialData = {
          findings: '测试\n\r\t\"\'\\/<>&',
          diagnosis: '诊断结论：包含<html>标签</html>'
        };

        const result = service.detectJsonFormat(specialData);

        expect(result.format).toBe('minimal');
      });

      it('应该处理含有Unicode字符的数据', () => {
        const unicodeData = {
          findings: '🏥 患者主诉：头痛、发热 ☀️',
          diagnosis: '诊断：普通感冒 💊'
        };

        const result = service.detectJsonFormat(unicodeData);

        expect(result.format).toBe('minimal');
      });

      it('应该处理嵌套很深的对象', () => {
        const nestedData = {
          findings: '测试',
          diagnosis: '诊断',
          content: {
            level1: {
              level2: {
                level3: {
                  level4: {
                    level5: { value: 'deep' }
                  }
                }
              }
            }
          }
        };

        const result = service.detectJsonFormat(nestedData);

        expect(result.format).toBe('minimal');
      });
    });
  });

  // =============================================================================
  // convertToStandard 测试
  // =============================================================================
  describe('convertToStandard', () => {
    describe('成功转换', () => {
      it('应该成功转换简化格式到标准格式', async () => {
        const mockStat = vi.mocked(fs.stat);
        mockStat.mockResolvedValue({
          birthtime: new Date('2025-01-01'),
          mtime: new Date('2025-01-02'),
        } as any);

        const minimalData = {
          findings: '右肺上叶可见一类圆形结节影',
          diagnosis: '右肺上叶良性结节可能性大'
        };

        const detection = service.detectJsonFormat(minimalData);
        const result = await service.convertToStandard(minimalData, testCasePath, detection);

        expect(result.success).toBe(true);
        expect(result.converted.id).toBe('case_001');
        expect(result.converted.path).toBe(testCasePath);
        expect(result.converted.findings).toBe(minimalData.findings);
        expect(result.converted.diagnosis).toBe(minimalData.diagnosis);
        expect(result.converted.extra_info).toEqual([]);
        expect(result.converted.high_value_images).toEqual([]);
        expect(result.converted.content).toEqual({});
        expect(result.converted.annotatedBy).toBe('migrated_user');
        expect(result.convertedFields.length).toBeGreaterThan(0);
      });

      it('应该保留原有字段并只填充缺失字段', async () => {
        const mockStat = vi.mocked(fs.stat);
        mockStat.mockResolvedValue({
          birthtime: new Date('2025-01-01'),
        } as any);

        const partialData = {
          findings: '测试征象',
          diagnosis: '测试诊断',
          extra_info: ['已存在的标签'],
          annotatedBy: 'original_user'
        };

        const detection = service.detectJsonFormat(partialData);
        const result = await service.convertToStandard(partialData, testCasePath, detection);

        expect(result.success).toBe(true);
        expect(result.converted.extra_info).toEqual(['已存在的标签']);
        expect(result.converted.annotatedBy).toBe('original_user');
      });

      it('应该为空findings/diagnosis填充占位符', async () => {
        const mockStat = vi.mocked(fs.stat);
        mockStat.mockResolvedValue({ birthtime: new Date() } as any);

        const emptyData = {
          findings: '',
          diagnosis: ''
        };

        const detection = service.detectJsonFormat(emptyData);
        const result = await service.convertToStandard(emptyData, testCasePath, detection);

        expect(result.success).toBe(true);
        expect(result.converted.findings).toBe('{Need To Fill With Context}');
        expect(result.converted.diagnosis).toBe('{Need To Fill With Context}');
        expect(result.warnings.length).toBeGreaterThan(0);
      });

      it('应该正确记录所有转换的字段', async () => {
        const mockStat = vi.mocked(fs.stat);
        mockStat.mockResolvedValue({ birthtime: new Date() } as any);

        const minimalData = {
          findings: '测试征象',
          diagnosis: '测试诊断'
        };

        const detection = service.detectJsonFormat(minimalData);
        const result = await service.convertToStandard(minimalData, testCasePath, detection);

        // 验证转换字段记录
        const convertedFieldNames = result.convertedFields.map(f => f.fieldName);
        expect(convertedFieldNames).toContain('id');
        expect(convertedFieldNames).toContain('path');
        expect(convertedFieldNames).toContain('extra_info');
        expect(convertedFieldNames).toContain('high_value_images');
        expect(convertedFieldNames).toContain('content');

        // 每个字段应该标记为默认值
        result.convertedFields.forEach(field => {
          expect(field.isDefault).toBe(true);
        });
      });
    });

    describe('转换失败', () => {
      it('应该在无效格式时抛出ConversionError', async () => {
        const invalidData = { random: 'data' };
        const detection = service.detectJsonFormat(invalidData);

        await expect(
          service.convertToStandard(invalidData, testCasePath, detection)
        ).rejects.toThrow(ConversionError);
      });

      it('应该为标准格式直接返回不做转换', async () => {
        const standardData = {
          id: 'case_001',
          path: testCasePath,
          findings: '测试征象',
          diagnosis: '测试诊断',
          extra_info: [],
          high_value_images: [],
          content: {},
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          annotatedBy: 'doctor'
        };

        const detection = service.detectJsonFormat(standardData);
        const result = await service.convertToStandard(standardData, testCasePath, detection);

        expect(result.success).toBe(true);
        expect(result.convertedFields).toHaveLength(0);
        expect(result.warnings).toHaveLength(0);
      });
    });

    describe('极端转换场景', () => {
      it('应该处理findings/diagnosis只有空格的情况', async () => {
        const mockStat = vi.mocked(fs.stat);
        mockStat.mockResolvedValue({ birthtime: new Date() } as any);

        const whitespaceData = {
          findings: '   ',
          diagnosis: '\t\n'
        };

        const detection = service.detectJsonFormat(whitespaceData);
        const result = await service.convertToStandard(whitespaceData, testCasePath, detection);

        expect(result.converted.findings).toBe('{Need To Fill With Context}');
        expect(result.converted.diagnosis).toBe('{Need To Fill With Context}');
      });

      it('应该处理路径中包含特殊字符的病例', async () => {
        const mockStat = vi.mocked(fs.stat);
        mockStat.mockResolvedValue({ birthtime: new Date() } as any);

        const specialPath = '/test/CT/病例 (1)/测试-case_001';
        const minimalData = {
          findings: '测试征象',
          diagnosis: '测试诊断'
        };

        const detection = service.detectJsonFormat(minimalData);
        const result = await service.convertToStandard(minimalData, specialPath, detection);

        expect(result.converted.id).toBe('测试-case_001');
        expect(result.converted.path).toBe(specialPath);
      });

      it('应该处理超长路径', async () => {
        const mockStat = vi.mocked(fs.stat);
        mockStat.mockResolvedValue({ birthtime: new Date() } as any);

        const longPath = '/very/long/' + 'nested/'.repeat(50) + 'case_001';
        const minimalData = {
          findings: '测试征象',
          diagnosis: '测试诊断'
        };

        const detection = service.detectJsonFormat(minimalData);
        const result = await service.convertToStandard(minimalData, longPath, detection);

        expect(result.success).toBe(true);
        expect(result.converted.path).toBe(longPath);
      });
    });
  });

  // =============================================================================
  // backupOriginalFile 测试
  // =============================================================================
  describe('backupOriginalFile', () => {
    it('应该正确创建备份文件', async () => {
      const mockMkdir = vi.mocked(fs.mkdir);
      const mockWriteFile = vi.mocked(fs.writeFile);

      mockMkdir.mockResolvedValue(undefined);
      mockWriteFile.mockResolvedValue(undefined);

      const originalData = { findings: '测试', diagnosis: '诊断' };
      const result = await service.backupOriginalFile(testAnnotationFile, originalData);

      expect(result).toContain('annotation_backup_');
      expect(result).toContain('.json');
      expect(mockMkdir).toHaveBeenCalledWith(
        expect.stringContaining('annotation_backups'),
        { recursive: true }
      );
      expect(mockWriteFile).toHaveBeenCalled();

      // 验证备份内容结构
      const writeCall = mockWriteFile.mock.calls[0];
      const backupContent = JSON.parse(writeCall[1] as string);
      expect(backupContent.originalFile).toBe(testAnnotationFile);
      expect(backupContent.originalData).toEqual(originalData);
      expect(backupContent.backedUpAt).toBeDefined();
    });

    it('应该在创建备份目录失败时抛出错误', async () => {
      const mockMkdir = vi.mocked(fs.mkdir);
      mockMkdir.mockRejectedValue(new Error('权限不足'));

      const originalData = { findings: '测试', diagnosis: '诊断' };

      await expect(
        service.backupOriginalFile(testAnnotationFile, originalData)
      ).rejects.toThrow();
    });
  });

  // =============================================================================
  // restoreFromBackup 测试
  // =============================================================================
  describe('restoreFromBackup', () => {
    it('应该正确从备份恢复数据', async () => {
      const mockReadFile = vi.mocked(fs.readFile);
      const mockWriteFile = vi.mocked(fs.writeFile);

      const backupContent = {
        originalFile: testAnnotationFile,
        backedUpAt: new Date().toISOString(),
        originalData: {
          findings: '原始征象',
          diagnosis: '原始诊断'
        }
      };

      mockReadFile.mockResolvedValue(JSON.stringify(backupContent));
      mockWriteFile.mockResolvedValue(undefined);

      const result = await service.restoreFromBackup('/backup/file.json');

      expect(result.success).toBe(true);
      expect(result.restoredPath).toBe(testAnnotationFile);
      expect(mockWriteFile).toHaveBeenCalledWith(
        testAnnotationFile,
        JSON.stringify(backupContent.originalData, null, 2),
        'utf-8'
      );
    });

    it('应该在备份文件格式无效时返回失败', async () => {
      const mockReadFile = vi.mocked(fs.readFile);
      mockReadFile.mockResolvedValue(JSON.stringify({ invalid: 'data' }));

      const result = await service.restoreFromBackup('/backup/file.json');

      expect(result.success).toBe(false);
      expect(result.error).toBe('备份文件格式无效');
    });

    it('应该在读取备份文件失败时返回错误', async () => {
      const mockReadFile = vi.mocked(fs.readFile);
      mockReadFile.mockRejectedValue(new Error('文件不存在'));

      const result = await service.restoreFromBackup('/nonexistent/backup.json');

      expect(result.success).toBe(false);
      expect(result.error).toContain('文件不存在');
    });

    it('应该在恢复写入失败时返回错误', async () => {
      const mockReadFile = vi.mocked(fs.readFile);
      const mockWriteFile = vi.mocked(fs.writeFile);

      const backupContent = {
        originalFile: testAnnotationFile,
        originalData: { findings: '测试', diagnosis: '诊断' }
      };

      mockReadFile.mockResolvedValue(JSON.stringify(backupContent));
      mockWriteFile.mockRejectedValue(new Error('写入失败'));

      const result = await service.restoreFromBackup('/backup/file.json');

      expect(result.success).toBe(false);
      expect(result.error).toContain('写入失败');
    });
  });

  // =============================================================================
  // listBackups 测试
  // =============================================================================
  describe('listBackups', () => {
    it('应该正确列出所有备份文件', async () => {
      const mockReaddir = vi.mocked(fs.readdir);
      const mockReadFile = vi.mocked(fs.readFile);

      mockReaddir.mockResolvedValue([
        'annotation_backup_2025-01-01.json',
        'annotation_backup_2025-01-02.json',
        'other_file.txt'
      ] as any);

      mockReadFile
        .mockResolvedValueOnce(JSON.stringify({
          originalFile: testAnnotationFile,
          backedUpAt: '2025-01-01T10:00:00Z'
        }))
        .mockResolvedValueOnce(JSON.stringify({
          originalFile: testAnnotationFile,
          backedUpAt: '2025-01-02T10:00:00Z'
        }));

      const result = await service.listBackups(testCasePath);

      expect(result).toHaveLength(2);
      // 应该按时间降序排列
      expect(result[0].backedUpAt).toBe('2025-01-02T10:00:00Z');
      expect(result[1].backedUpAt).toBe('2025-01-01T10:00:00Z');
    });

    it('应该在备份目录不存在时返回空数组', async () => {
      const mockReaddir = vi.mocked(fs.readdir);
      mockReaddir.mockRejectedValue(new Error('目录不存在'));

      const result = await service.listBackups(testCasePath);

      expect(result).toEqual([]);
    });

    it('应该跳过无法解析的备份文件', async () => {
      const mockReaddir = vi.mocked(fs.readdir);
      const mockReadFile = vi.mocked(fs.readFile);

      mockReaddir.mockResolvedValue([
        'valid_backup.json',
        'corrupted_backup.json'
      ] as any);

      mockReadFile
        .mockResolvedValueOnce(JSON.stringify({
          originalFile: testAnnotationFile,
          backedUpAt: '2025-01-01T10:00:00Z'
        }))
        .mockResolvedValueOnce('invalid json content');

      const result = await service.listBackups(testCasePath);

      expect(result).toHaveLength(1);
    });
  });

  // =============================================================================
  // cleanupOldBackups 测试
  // =============================================================================
  describe('cleanupOldBackups', () => {
    it('应该保留最近的N个备份并删除旧备份', async () => {
      const mockReaddir = vi.mocked(fs.readdir);
      const mockReadFile = vi.mocked(fs.readFile);
      const mockUnlink = vi.mocked(fs.unlink);

      mockReaddir.mockResolvedValue([
        'backup_1.json',
        'backup_2.json',
        'backup_3.json',
        'backup_4.json',
        'backup_5.json',
        'backup_6.json',
        'backup_7.json'
      ] as any);

      // 模拟7个备份文件的内容（按时间降序）
      for (let i = 7; i >= 1; i--) {
        mockReadFile.mockResolvedValueOnce(JSON.stringify({
          originalFile: testAnnotationFile,
          backedUpAt: `2025-01-0${i}T10:00:00Z`
        }));
      }

      mockUnlink.mockResolvedValue(undefined);

      const deletedCount = await service.cleanupOldBackups(testCasePath, 5);

      expect(deletedCount).toBe(2);
      expect(mockUnlink).toHaveBeenCalledTimes(2);
    });

    it('应该在备份数量不超过限制时不删除任何文件', async () => {
      const mockReaddir = vi.mocked(fs.readdir);
      const mockReadFile = vi.mocked(fs.readFile);
      const mockUnlink = vi.mocked(fs.unlink);

      mockReaddir.mockResolvedValue([
        'backup_1.json',
        'backup_2.json'
      ] as any);

      mockReadFile
        .mockResolvedValueOnce(JSON.stringify({ originalFile: testAnnotationFile, backedUpAt: '2025-01-01T10:00:00Z' }))
        .mockResolvedValueOnce(JSON.stringify({ originalFile: testAnnotationFile, backedUpAt: '2025-01-02T10:00:00Z' }));

      const deletedCount = await service.cleanupOldBackups(testCasePath, 5);

      expect(deletedCount).toBe(0);
      expect(mockUnlink).not.toHaveBeenCalled();
    });

    it('应该忽略删除失败的文件并继续处理', async () => {
      const mockReaddir = vi.mocked(fs.readdir);
      const mockReadFile = vi.mocked(fs.readFile);
      const mockUnlink = vi.mocked(fs.unlink);

      mockReaddir.mockResolvedValue([
        'backup_1.json',
        'backup_2.json',
        'backup_3.json'
      ] as any);

      mockReadFile
        .mockResolvedValueOnce(JSON.stringify({ originalFile: testAnnotationFile, backedUpAt: '2025-01-03T10:00:00Z' }))
        .mockResolvedValueOnce(JSON.stringify({ originalFile: testAnnotationFile, backedUpAt: '2025-01-02T10:00:00Z' }))
        .mockResolvedValueOnce(JSON.stringify({ originalFile: testAnnotationFile, backedUpAt: '2025-01-01T10:00:00Z' }));

      mockUnlink
        .mockRejectedValueOnce(new Error('删除失败'))
        .mockResolvedValueOnce(undefined);

      const deletedCount = await service.cleanupOldBackups(testCasePath, 1);

      // 尝试删除2个，1个失败，1个成功
      expect(deletedCount).toBe(1);
    });
  });

  // =============================================================================
  // batchConvert 测试
  // =============================================================================
  describe('batchConvert', () => {
    it('应该成功批量转换多个文件', async () => {
      const mockReaddir = vi.mocked(fs.readdir);
      const mockReadFile = vi.mocked(fs.readFile);
      const mockWriteFile = vi.mocked(fs.writeFile);
      const mockMkdir = vi.mocked(fs.mkdir);
      const mockStat = vi.mocked(fs.stat);

      // 模拟目录结构
      mockReaddir
        .mockResolvedValueOnce([
          { isDirectory: () => true, isFile: () => false, name: 'case_001' },
          { isDirectory: () => true, isFile: () => false, name: 'case_002' },
        ] as any)
        .mockResolvedValueOnce([
          { isDirectory: () => false, isFile: () => true, name: 'annotation.json' },
        ] as any)
        .mockResolvedValueOnce([
          { isDirectory: () => false, isFile: () => true, name: 'annotation.json' },
        ] as any);

      // 模拟文件内容
      mockReadFile
        .mockResolvedValueOnce(JSON.stringify({
          findings: '征象1',
          diagnosis: '诊断1'
        }))
        .mockResolvedValueOnce(JSON.stringify({
          findings: '征象2',
          diagnosis: '诊断2'
        }));

      mockStat.mockResolvedValue({ birthtime: new Date() } as any);
      mockMkdir.mockResolvedValue(undefined);
      mockWriteFile.mockResolvedValue(undefined);

      const result = await service.batchConvert('/test', {
        enableAutoConvert: true,
        createBackup: true
      });

      expect(result.totalFiles).toBe(2);
      expect(result.successful).toBe(2);
      expect(result.failed).toBe(0);
    });

    it('应该正确调用回调函数', async () => {
      const mockReaddir = vi.mocked(fs.readdir);
      const mockReadFile = vi.mocked(fs.readFile);
      const mockWriteFile = vi.mocked(fs.writeFile);
      const mockMkdir = vi.mocked(fs.mkdir);
      const mockStat = vi.mocked(fs.stat);

      mockReaddir
        .mockResolvedValueOnce([
          { isDirectory: () => true, isFile: () => false, name: 'case_001' },
        ] as any)
        .mockResolvedValueOnce([
          { isDirectory: () => false, isFile: () => true, name: 'annotation.json' },
        ] as any);

      mockReadFile.mockResolvedValue(JSON.stringify({
        findings: '征象',
        diagnosis: '诊断'
      }));

      mockStat.mockResolvedValue({ birthtime: new Date() } as any);
      mockMkdir.mockResolvedValue(undefined);
      mockWriteFile.mockResolvedValue(undefined);

      const onBeforeConvert = vi.fn();
      const onAfterConvert = vi.fn();

      await service.batchConvert('/test', {
        onBeforeConvert,
        onAfterConvert
      });

      expect(onBeforeConvert).toHaveBeenCalled();
      expect(onAfterConvert).toHaveBeenCalled();
    });

    it('应该处理转换失败并调用错误回调', async () => {
      const mockReaddir = vi.mocked(fs.readdir);
      const mockReadFile = vi.mocked(fs.readFile);

      mockReaddir
        .mockResolvedValueOnce([
          { isDirectory: () => true, isFile: () => false, name: 'case_001' },
        ] as any)
        .mockResolvedValueOnce([
          { isDirectory: () => false, isFile: () => true, name: 'annotation.json' },
        ] as any);

      // 返回无效JSON
      mockReadFile.mockResolvedValue('invalid json');

      const onError = vi.fn();

      const result = await service.batchConvert('/test', {
        onError
      });

      expect(result.failed).toBe(1);
      expect(onError).toHaveBeenCalled();
    });
  });
});
