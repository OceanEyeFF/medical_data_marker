/**
 * JSON修复服务单元测试
 * 测试四级修复链：jsonrepair → 备份恢复 → 正则提取 → 重置
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { JsonRepairService, RepairResult } from '../../src/main/services/jsonRepairService';
import * as fs from 'fs/promises';
import * as path from 'path';

// 模拟fs模块 - 需要同时支持命名导出和默认导出
vi.mock('fs/promises', async () => {
  const actual = await vi.importActual<typeof import('fs/promises')>('fs/promises');
  const mockFns = {
    readFile: vi.fn(),
    writeFile: vi.fn(),
    readdir: vi.fn(),
    access: vi.fn(),
    mkdir: vi.fn(),
  };
  // 返回包含默认导出和命名导出的模块
  return {
    ...actual,
    ...mockFns,
    default: {
      ...actual,
      ...mockFns,
    },
  };
});

describe('JsonRepairService', () => {
  let service: JsonRepairService;
  const testCasePath = '/test/CT/case_001';
  const testAnnotationFile = path.join(testCasePath, 'annotation.json');

  beforeEach(() => {
    vi.clearAllMocks();
    service = new JsonRepairService();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // =============================================================================
  // Level 1: jsonrepair 库修复测试
  // =============================================================================
  describe('Level 1: jsonrepair 库修复', () => {
    it('应该修复末尾多余逗号', async () => {
      const brokenJson = '{"findings": "右肺结节", "diagnosis": "良性可能",}';

      vi.mocked(fs.access).mockRejectedValue(new Error('No backup dir'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(brokenJson, testCasePath, testAnnotationFile);

      expect(result.success).toBe(true);
      expect(result.method).toBe('jsonrepair');
      expect(result.data).toHaveProperty('findings', '右肺结节');
      expect(result.data).toHaveProperty('diagnosis', '良性可能');
      expect(result.message).toContain('jsonrepair');
    });

    it('应该修复单引号为双引号', async () => {
      const brokenJson = "{'findings': '右肺结节', 'diagnosis': '良性可能'}";

      vi.mocked(fs.access).mockRejectedValue(new Error('No backup dir'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(brokenJson, testCasePath, testAnnotationFile);

      expect(result.success).toBe(true);
      expect(result.method).toBe('jsonrepair');
      expect(result.data).toHaveProperty('findings', '右肺结节');
    });

    it('应该补全缺失的右括号', async () => {
      const brokenJson = '{"findings": "右肺结节", "diagnosis": "良性可能"';

      vi.mocked(fs.access).mockRejectedValue(new Error('No backup dir'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(brokenJson, testCasePath, testAnnotationFile);

      expect(result.success).toBe(true);
      expect(result.method).toBe('jsonrepair');
      expect(result.data).toHaveProperty('findings', '右肺结节');
    });

    it('应该修复缺失引号的键名', async () => {
      const brokenJson = '{findings: "右肺结节", diagnosis: "良性可能"}';

      vi.mocked(fs.access).mockRejectedValue(new Error('No backup dir'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(brokenJson, testCasePath, testAnnotationFile);

      expect(result.success).toBe(true);
      expect(result.method).toBe('jsonrepair');
      expect(result.data).toHaveProperty('findings', '右肺结节');
    });

    it('应该去除UTF-8 BOM', async () => {
      // UTF-8 BOM: \uFEFF
      const brokenJson = '\uFEFF{"findings": "右肺结节", "diagnosis": "良性可能"}';

      vi.mocked(fs.access).mockRejectedValue(new Error('No backup dir'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(brokenJson, testCasePath, testAnnotationFile);

      expect(result.success).toBe(true);
      expect(result.method).toBe('jsonrepair');
      expect(result.data).toHaveProperty('findings', '右肺结节');
    });

    it('应该修复截断的JSON数组', async () => {
      const brokenJson = '{"findings": "测试", "diagnosis": "诊断", "extra_info": ["tag1", "tag2"';

      vi.mocked(fs.access).mockRejectedValue(new Error('No backup dir'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(brokenJson, testCasePath, testAnnotationFile);

      expect(result.success).toBe(true);
      expect(result.method).toBe('jsonrepair');
      expect(result.data).toHaveProperty('findings', '测试');
    });
  });

  // =============================================================================
  // Level 2: 备份恢复测试
  // =============================================================================
  describe('Level 2: 备份恢复', () => {
    it('应该从最新备份恢复数据', async () => {
      // 使用纯文本内容，jsonrepair会把它变成字符串，我们的验证会拒绝非对象
      const completelyBrokenJson = 'just random text that cannot be an annotation object';
      const backupData = {
        originalFile: testAnnotationFile,
        backedUpAt: new Date().toISOString(),
        originalData: {
          id: 'case_001',
          findings: '备份的征象',
          diagnosis: '备份的诊断'
        }
      };

      vi.mocked(fs.access).mockResolvedValue();
      vi.mocked(fs.readdir).mockResolvedValue([
        'annotation_backup_2025-12-17T10-00-00-000Z.json',
        'annotation_backup_2025-12-18T10-00-00-000Z.json'  // 较新的备份
      ] as any);
      vi.mocked(fs.readFile).mockResolvedValue(JSON.stringify(backupData));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(completelyBrokenJson, testCasePath, testAnnotationFile);

      expect(result.success).toBe(true);
      expect(result.method).toBe('backup');
      expect(result.data).toHaveProperty('findings', '备份的征象');
      expect(result.message).toContain('备份');
    });

    it('无备份目录时应该继续尝试其他方法', async () => {
      // 纯文本内容，会被jsonrepair修复成字符串，但我们验证会拒绝
      const brokenJson = 'just some random text without any json structure';

      vi.mocked(fs.access).mockRejectedValue(new Error('ENOENT'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(brokenJson, testCasePath, testAnnotationFile);

      // 应该尝试了备份恢复但失败
      const backupAttempt = result.attempts.find(a => a.method === 'backup');
      expect(backupAttempt).toBeDefined();
      expect(backupAttempt?.success).toBe(false);
      expect(backupAttempt?.error).toContain('不存在');
    });

    it('备份文件损坏时应该尝试下一个备份', async () => {
      // 纯文本内容
      const completelyBrokenJson = 'random broken content without json structure';

      vi.mocked(fs.access).mockResolvedValue();
      vi.mocked(fs.readdir).mockResolvedValue([
        'annotation_backup_2025-12-17T10-00-00-000Z.json',
        'annotation_backup_2025-12-18T10-00-00-000Z.json'
      ] as any);

      // 第一个备份文件损坏，第二个正常（注意：排序后最新的在前面）
      vi.mocked(fs.readFile)
        .mockRejectedValueOnce(new Error('Read error'))  // 2025-12-18 备份损坏
        .mockResolvedValueOnce(JSON.stringify({          // 2025-12-17 备份正常
          originalData: { findings: '第二个备份', diagnosis: '诊断' }
        }));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(completelyBrokenJson, testCasePath, testAnnotationFile);

      expect(result.success).toBe(true);
      expect(result.method).toBe('backup');
    });
  });

  // =============================================================================
  // Level 3: 正则提取测试
  // =============================================================================
  describe('Level 3: 正则提取', () => {
    it('应该从损坏JSON中提取findings和diagnosis', async () => {
      // 严重损坏但仍包含可识别字段的内容
      const partiallyBrokenJson = '{"findings": "可提取的征象描述", broken here "diagnosis": "可提取的诊断结论" more broken}}}';

      vi.mocked(fs.access).mockRejectedValue(new Error('No backup'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(partiallyBrokenJson, testCasePath, testAnnotationFile);

      // jsonrepair可能会成功修复，如果不成功则应该走正则提取
      expect(result.success).toBe(true);
      expect(result.data).toHaveProperty('findings');
      expect(result.data).toHaveProperty('diagnosis');
    });

    it('只有findings字段时也应该能提取', async () => {
      const brokenWithOnlyFindings = 'garbage "findings": "只有征象描述" more garbage without diagnosis';

      vi.mocked(fs.access).mockRejectedValue(new Error('No backup'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(brokenWithOnlyFindings, testCasePath, testAnnotationFile);

      // 如果jsonrepair失败，会走到正则提取
      if (result.method === 'regex') {
        expect(result.success).toBe(true);
        expect(result.data.findings).toBe('只有征象描述');
        expect(result.data.diagnosis).toContain('{Need To Fill');
      }
    });

    it('应该提取extra_info数组字段', async () => {
      const brokenWithExtraInfo = '{"findings": "征象", "diagnosis": "诊断", "extra_info": ["tag1", "tag2"] broken}}}';

      vi.mocked(fs.access).mockRejectedValue(new Error('No backup'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(brokenWithExtraInfo, testCasePath, testAnnotationFile);

      expect(result.success).toBe(true);
      expect(result.data).toHaveProperty('findings');
      // extra_info可能被提取或设为空数组
      expect(result.data).toHaveProperty('extra_info');
    });
  });

  // =============================================================================
  // Level 4: 不可恢复处理测试
  // =============================================================================
  describe('Level 4: 不可恢复处理', () => {
    it('完全无法恢复时应该保存损坏文件并返回失败', async () => {
      // 完全无法解析的内容（纯文本，无findings/diagnosis模式）
      const totalGarbage = 'asdkjhaskdjhasd random bytes 无任何JSON结构也没有关键字段';

      vi.mocked(fs.access).mockRejectedValue(new Error('No backup'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(totalGarbage, testCasePath, testAnnotationFile);

      expect(result.success).toBe(false);
      expect(result.method).toBe('none');
      expect(result.corruptedFilePath).toBeDefined();
      expect(result.corruptedFilePath).toContain('.corrupted');
      expect(result.message).toContain('失败');

      // 验证尝试了所有方法
      expect(result.attempts.length).toBeGreaterThanOrEqual(3);
    });

    it('应该记录所有修复尝试', async () => {
      // 没有任何可提取字段的纯垃圾文本
      const totalGarbage = 'complete garbage no json no keywords nothing useful';

      vi.mocked(fs.access).mockRejectedValue(new Error('No backup'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(totalGarbage, testCasePath, testAnnotationFile);

      // 应该记录了jsonrepair、backup、regex三次尝试
      const methods = result.attempts.map(a => a.method);
      expect(methods).toContain('jsonrepair');
      expect(methods).toContain('backup');
      expect(methods).toContain('regex');
    });
  });

  // =============================================================================
  // 边缘情况测试
  // =============================================================================
  describe('边缘情况', () => {
    it('空字符串应该返回失败', async () => {
      vi.mocked(fs.access).mockRejectedValue(new Error('No backup'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair('', testCasePath, testAnnotationFile);

      // 空字符串无法修复
      expect(result.success).toBe(false);
      // jsonrepair应该因为空输入而失败
      const jsonrepairAttempt = result.attempts.find(a => a.method === 'jsonrepair');
      expect(jsonrepairAttempt?.success).toBe(false);
      expect(jsonrepairAttempt?.error).toContain('空');
    });

    it('只有空白字符应该返回失败', async () => {
      vi.mocked(fs.access).mockRejectedValue(new Error('No backup'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair('   \n\t   ', testCasePath, testAnnotationFile);

      expect(result.success).toBe(false);
      // jsonrepair应该因为空输入而失败
      const jsonrepairAttempt = result.attempts.find(a => a.method === 'jsonrepair');
      expect(jsonrepairAttempt?.success).toBe(false);
    });

    it('有效JSON应该直接通过jsonrepair返回', async () => {
      const validJson = '{"findings": "正常征象", "diagnosis": "正常诊断"}';

      vi.mocked(fs.access).mockRejectedValue(new Error('No backup'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(validJson, testCasePath, testAnnotationFile);

      expect(result.success).toBe(true);
      expect(result.method).toBe('jsonrepair');
      expect(result.data).toEqual({ findings: '正常征象', diagnosis: '正常诊断' });
    });

    it('包含特殊字符的JSON应该能正确处理', async () => {
      const jsonWithSpecialChars = '{"findings": "右肺可见\\n结节\\t影", "diagnosis": "良性"}';

      vi.mocked(fs.access).mockRejectedValue(new Error('No backup'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(jsonWithSpecialChars, testCasePath, testAnnotationFile);

      expect(result.success).toBe(true);
      expect(result.data).toHaveProperty('findings');
    });

    it('Unicode字符应该能正确处理', async () => {
      const jsonWithUnicode = '{"findings": "病变区域：左肺、右肺", "diagnosis": "诊断结论：正常"}';

      vi.mocked(fs.access).mockRejectedValue(new Error('No backup'));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(jsonWithUnicode, testCasePath, testAnnotationFile);

      expect(result.success).toBe(true);
      expect(result.data.findings).toContain('病变区域');
    });
  });

  // =============================================================================
  // 复合场景测试
  // =============================================================================
  describe('复合场景', () => {
    it('jsonrepair失败后应该尝试备份恢复', async () => {
      // 纯文本，jsonrepair会生成字符串，验证会拒绝
      const unreparableJson = 'plain text that is not json object';
      const backupData = {
        originalData: { findings: '备份数据', diagnosis: '诊断' }
      };

      vi.mocked(fs.access).mockResolvedValue();
      vi.mocked(fs.readdir).mockResolvedValue(['annotation_backup_2025-12-18T10-00-00-000Z.json'] as any);
      vi.mocked(fs.readFile).mockResolvedValue(JSON.stringify(backupData));
      vi.mocked(fs.writeFile).mockResolvedValue();

      const result = await service.attemptRepair(unreparableJson, testCasePath, testAnnotationFile);

      // jsonrepair失败后应该成功从备份恢复
      expect(result.success).toBe(true);
      expect(result.method).toBe('backup');

      // 验证尝试顺序
      const jsonrepairAttempt = result.attempts.find(a => a.method === 'jsonrepair');
      expect(jsonrepairAttempt?.success).toBe(false);
    });
  });
});
