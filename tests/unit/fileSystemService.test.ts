/**
 * 文件系统服务单元测试
 * 测试路径验证、递归扫描、删除逻辑、病例信息获取
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { FileSystemService } from '../../src/main/services/fileSystemService';
import type { DeleteProgress, DeleteResult, CaseInfo } from '../../src/types/fileSystem';
import * as fs from 'fs/promises';
import * as path from 'path';

// 模拟fs模块
vi.mock('fs/promises', async () => {
  const actual = await vi.importActual<typeof import('fs/promises')>('fs/promises');
  const mockFns = {
    readFile: vi.fn(),
    writeFile: vi.fn(),
    readdir: vi.fn(),
    access: vi.fn(),
    mkdir: vi.fn(),
    stat: vi.fn(),
    unlink: vi.fn(),
    rmdir: vi.fn(),
  };
  return {
    ...actual,
    ...mockFns,
    default: {
      ...actual,
      ...mockFns,
    },
  };
});

// 模拟 validation.ts
vi.mock('../../src/main/utils/validation.js', () => ({
  validatePath: vi.fn((p: string) => {
    if (!path.isAbsolute(p)) throw new Error('必须使用绝对路径');
    if (p.includes('..')) throw new Error('路径包含无效序列');
  })
}));

describe('FileSystemService', () => {
  let service: FileSystemService;
  const testWorkDir = '/data/medical';
  const testModalityType = 'CT';
  const testCaseId = 'case_001';
  const testCasePath = path.join(testWorkDir, testModalityType, testCaseId);

  beforeEach(() => {
    vi.clearAllMocks();
    service = new FileSystemService();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // =============================================================================
  // getCaseInfo 测试
  // =============================================================================
  describe('getCaseInfo', () => {
    it('应该正确获取病例信息', async () => {
      // 模拟路径存在检查
      vi.mocked(fs.access)
        .mockResolvedValueOnce(undefined) // pathExists check
        .mockResolvedValueOnce(undefined); // fileExists for annotation.json

      // 模拟目录状态（第一次 stat 调用）
      const mockDirStats = {
        isDirectory: () => true,
        isFile: () => false,
        birthtime: new Date('2024-01-01'),
        mtime: new Date('2024-01-10'),
        size: 0
      } as any;

      // 模拟文件大小（后续的 stat 调用）
      const mockFileStats = {
        size: 1024 * 100, // 100KB per file
        isFile: () => true,
        isDirectory: () => false,
        birthtime: new Date('2024-01-01'),
        mtime: new Date('2024-01-10')
      } as any;

      // 按调用顺序设置 stat mock
      vi.mocked(fs.stat)
        .mockResolvedValueOnce(mockDirStats) // getCaseInfo 中的第一次检查
        .mockResolvedValue(mockFileStats); // 计算文件大小时的调用

      // 模拟递归扫描返回3个文件
      vi.mocked(fs.readdir)
        .mockResolvedValueOnce([
          { name: 'image1.dcm', isFile: () => true, isDirectory: () => false },
          { name: 'image2.dcm', isFile: () => true, isDirectory: () => false },
          { name: 'annotation.json', isFile: () => true, isDirectory: () => false }
        ] as any);

      const result = await service.getCaseInfo(testCasePath);

      expect(result.caseId).toBe(testCaseId);
      expect(result.modalityType).toBe(testModalityType);
      expect(result.path).toBe(testCasePath);
      expect(result.fileCount).toBe(3);
      expect(result.hasAnnotation).toBe(true);
      expect(result.size).toBeGreaterThan(0);
    });

    it('应该在目录不存在时抛出错误', async () => {
      vi.mocked(fs.access).mockRejectedValue(new Error('ENOENT'));

      await expect(service.getCaseInfo(testCasePath))
        .rejects.toThrow('DIRECTORY_NOT_FOUND');
    });

    it('应该在路径不是目录时抛出错误', async () => {
      vi.mocked(fs.access).mockResolvedValue(undefined);

      const mockFileStats = {
        isDirectory: () => false,
        isFile: () => true
      } as any;
      vi.mocked(fs.stat).mockResolvedValue(mockFileStats);

      await expect(service.getCaseInfo(testCasePath))
        .rejects.toThrow('NOT_A_DIRECTORY');
    });
  });

  // =============================================================================
  // deleteDirectory 测试
  // =============================================================================
  describe('deleteDirectory', () => {
    it('应该成功删除空目录', async () => {
      // 模拟路径存在和验证通过
      vi.mocked(fs.access).mockResolvedValue(undefined);

      const mockDirStats = {
        isDirectory: () => true,
        isFile: () => false
      } as any;
      vi.mocked(fs.stat).mockResolvedValue(mockDirStats);

      // 模拟空目录
      vi.mocked(fs.readdir).mockResolvedValue([] as any);
      vi.mocked(fs.rmdir).mockResolvedValue(undefined);

      const result = await service.deleteDirectory(testCasePath);

      expect(result.success).toBe(true);
      expect(result.deletedPath).toBe(testCasePath);
      expect(result.deletedCount).toBe(0);
      expect(result.duration).toBeGreaterThanOrEqual(0);
    });

    it('应该成功删除包含文件的目录', async () => {
      // 模拟路径存在和验证通过
      vi.mocked(fs.access).mockResolvedValue(undefined);

      const mockDirStats = {
        isDirectory: () => true,
        isFile: () => false
      } as any;
      vi.mocked(fs.stat).mockResolvedValue(mockDirStats);

      // 模拟目录包含2个文件
      vi.mocked(fs.readdir)
        .mockResolvedValueOnce([
          { name: 'file1.dcm', isFile: () => true, isDirectory: () => false },
          { name: 'file2.dcm', isFile: () => true, isDirectory: () => false }
        ] as any)
        .mockResolvedValue([] as any); // 清理阶段返回空

      vi.mocked(fs.unlink).mockResolvedValue(undefined);
      vi.mocked(fs.rmdir).mockResolvedValue(undefined);

      const progressCallbacks: DeleteProgress[] = [];
      const onProgress = (progress: DeleteProgress) => {
        progressCallbacks.push(progress);
      };

      const result = await service.deleteDirectory(testCasePath, onProgress);

      expect(result.success).toBe(true);
      expect(result.deletedCount).toBe(2);

      // 验证进度回调
      expect(progressCallbacks.length).toBeGreaterThan(0);
      expect(progressCallbacks[0].phase).toBe('scanning');
      expect(progressCallbacks.some(p => p.phase === 'deleting')).toBe(true);
      expect(progressCallbacks[progressCallbacks.length - 1].phase).toBe('cleanup');
    });

    it('应该在路径验证失败时返回错误结果', async () => {
      vi.mocked(fs.access).mockRejectedValue(new Error('ENOENT'));

      const result = await service.deleteDirectory(testCasePath);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.deletedCount).toBe(0);
    });

    it('应该处理部分文件删除失败的情况', async () => {
      // 模拟路径存在和验证通过
      vi.mocked(fs.access).mockResolvedValue(undefined);

      const mockDirStats = {
        isDirectory: () => true,
        isFile: () => false
      } as any;
      vi.mocked(fs.stat).mockResolvedValue(mockDirStats);

      // 模拟3个文件
      vi.mocked(fs.readdir)
        .mockResolvedValueOnce([
          { name: 'file1.dcm', isFile: () => true, isDirectory: () => false },
          { name: 'file2.dcm', isFile: () => true, isDirectory: () => false },
          { name: 'file3.dcm', isFile: () => true, isDirectory: () => false }
        ] as any)
        .mockResolvedValue([] as any);

      // 第二个文件删除失败
      vi.mocked(fs.unlink)
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('Permission denied'))
        .mockResolvedValueOnce(undefined);

      vi.mocked(fs.rmdir).mockResolvedValue(undefined);

      const result = await service.deleteDirectory(testCasePath);

      expect(result.success).toBe(true);
      expect(result.deletedCount).toBe(2); // 只有2个成功删除
    });
  });

  // =============================================================================
  // 边界情况测试
  // =============================================================================
  describe('边界情况', () => {
    it('getCaseInfo 应该正确处理没有标注文件的病例', async () => {
      vi.mocked(fs.access)
        .mockResolvedValueOnce(undefined) // pathExists
        .mockRejectedValueOnce(new Error('ENOENT')); // fileExists for annotation.json

      const mockDirStats = {
        isDirectory: () => true,
        isFile: () => false,
        birthtime: new Date(),
        mtime: new Date()
      } as any;
      vi.mocked(fs.stat).mockResolvedValue(mockDirStats);

      vi.mocked(fs.readdir).mockResolvedValue([
        { name: 'image.dcm', isFile: () => true, isDirectory: () => false }
      ] as any);

      const result = await service.getCaseInfo(testCasePath);

      expect(result.hasAnnotation).toBe(false);
      expect(result.annotationPath).toBeUndefined();
    });

    it('deleteDirectory 应该正确报告进度百分比', async () => {
      vi.mocked(fs.access).mockResolvedValue(undefined);

      const mockDirStats = {
        isDirectory: () => true,
        isFile: () => false
      } as any;
      vi.mocked(fs.stat).mockResolvedValue(mockDirStats);

      // 模拟10个文件
      const files = Array.from({ length: 10 }, (_, i) => ({
        name: `file${i}.dcm`,
        isFile: () => true,
        isDirectory: () => false
      }));

      vi.mocked(fs.readdir)
        .mockResolvedValueOnce(files as any)
        .mockResolvedValue([] as any);

      vi.mocked(fs.unlink).mockResolvedValue(undefined);
      vi.mocked(fs.rmdir).mockResolvedValue(undefined);

      const progressCallbacks: DeleteProgress[] = [];
      await service.deleteDirectory(testCasePath, (p) => progressCallbacks.push(p));

      // 检查进度百分比递增
      const deletingProgress = progressCallbacks.filter(p => p.phase === 'deleting');
      expect(deletingProgress.length).toBeGreaterThan(0);

      // 最后一个删除进度应该是100%
      const lastDeletingProgress = deletingProgress[deletingProgress.length - 1];
      expect(lastDeletingProgress.percentage).toBe(100);
    });
  });

  // =============================================================================
  // 性能测试
  // =============================================================================
  describe('性能测试', () => {
    it('大量文件删除应该在合理时间内完成', async () => {
      vi.mocked(fs.access).mockResolvedValue(undefined);

      const mockDirStats = {
        isDirectory: () => true,
        isFile: () => false
      } as any;
      vi.mocked(fs.stat).mockResolvedValue(mockDirStats);

      // 模拟100个文件
      const files = Array.from({ length: 100 }, (_, i) => ({
        name: `file${i}.dcm`,
        isFile: () => true,
        isDirectory: () => false
      }));

      vi.mocked(fs.readdir)
        .mockResolvedValueOnce(files as any)
        .mockResolvedValue([] as any);

      vi.mocked(fs.unlink).mockResolvedValue(undefined);
      vi.mocked(fs.rmdir).mockResolvedValue(undefined);

      const result = await service.deleteDirectory(testCasePath);

      expect(result.success).toBe(true);
      expect(result.deletedCount).toBe(100);
      // 100个文件删除应该在5秒内完成（模拟环境）
      expect(result.duration).toBeLessThan(5000);
    });
  });
});
