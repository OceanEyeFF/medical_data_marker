/**
 * DICOM 转码服务单元测试
 *
 * 覆盖范围:
 * - 服务初始化与工具检测
 * - 单文件转码
 * - 批量转码（并发控制）
 * - 缓存机制
 * - 错误处理与降级
 * - 临时文件清理
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ----------------------------------------------------------
// Mock 系统模块（vi.mock 中不能引用外部变量，使用 vi.hoisted）
// ----------------------------------------------------------

const mocks = vi.hoisted(() => {
  return {
    execFileAsync: vi.fn(),
    mkdtemp: vi.fn(),
    rm: vi.fn(),
    stat: vi.fn(),
    access: vi.fn(),
  };
});

// Mock child_process
vi.mock('child_process', () => ({
  default: { execFile: vi.fn() },
  execFile: vi.fn(),
}));

// Mock util.promisify — 返回我们的 mockExecFileAsync
vi.mock('util', () => ({
  default: { promisify: () => mocks.execFileAsync },
  promisify: () => mocks.execFileAsync,
}));

// Mock fs/promises
vi.mock('fs/promises', () => ({
  default: {
    mkdtemp: (...args: any[]) => mocks.mkdtemp(...args),
    rm: (...args: any[]) => mocks.rm(...args),
    stat: (...args: any[]) => mocks.stat(...args),
    access: (...args: any[]) => mocks.access(...args),
  },
  mkdtemp: (...args: any[]) => mocks.mkdtemp(...args),
  rm: (...args: any[]) => mocks.rm(...args),
  stat: (...args: any[]) => mocks.stat(...args),
  access: (...args: any[]) => mocks.access(...args),
}));

// Mock os
vi.mock('os', () => ({
  default: { tmpdir: () => '/tmp' },
  tmpdir: () => '/tmp',
}));

// Mock path — 使用真正的 path 但允许导入
vi.mock('path', async (importOriginal) => {
  const actual = await importOriginal<typeof import('path')>();
  return { ...actual, default: actual };
});

// Mock crypto — 基于 input 内容返回确定性的 hash（相同 input → 相同 hash）
vi.mock('crypto', () => {
  const simpleHash = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash |= 0;
    }
    return Math.abs(hash).toString(16).padStart(12, '0');
  };
  const hashObj = {
    createHash: () => ({
      update: (input: string) => ({
        digest: () => simpleHash(input),
      }),
    }),
  };
  return { default: hashObj, ...hashObj };
});

// ----------------------------------------------------------
// 导入被测模块（必须在 vi.mock 之后）
// ----------------------------------------------------------
import { DicomTranscodeService } from '../../src/main/services/dicomTranscodeService';

// ----------------------------------------------------------
// 测试
// ----------------------------------------------------------

describe('DicomTranscodeService', () => {
  let service: DicomTranscodeService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new DicomTranscodeService();
    // 默认 mock: mkdtemp 返回临时目录
    mocks.mkdtemp.mockResolvedValue('/tmp/mdm-dicom-transcode-xxxxx');
    // 默认 mock: access 默认拒绝（打包路径不存在），避免检测到本地 resources/bin/
    mocks.access.mockRejectedValue(new Error('ENOENT'));
  });

  afterEach(async () => {
    mocks.rm.mockResolvedValue(undefined);
    await service.cleanup();
  });

  // ==========================================================
  // 初始化与工具检测
  // ==========================================================

  describe('initialize()', () => {
    it('应该检测到 gdcmconv 并优先使用', async () => {
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: 'gdcmconv 3.0.5', stderr: '' });

      await service.initialize();

      expect(service.getAvailableTool()).toBe('gdcmconv');
      expect(service.isReady()).toBe(true);
    });

    it('gdcmconv 不可用时应该回退到 dcmdjpeg', async () => {
      mocks.execFileAsync.mockRejectedValueOnce(new Error('not found'));
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: 'dcmdjpeg v3.6.4', stderr: '' });

      await service.initialize();

      expect(service.getAvailableTool()).toBe('dcmdjpeg');
      expect(service.isReady()).toBe(true);
    });

    it('两个工具都不可用时应该标记为不可用', async () => {
      mocks.execFileAsync.mockRejectedValueOnce(new Error('not found'));
      mocks.execFileAsync.mockRejectedValueOnce(new Error('not found'));

      await service.initialize();

      expect(service.getAvailableTool()).toBeNull();
      expect(service.isReady()).toBe(false);
    });

    it('重复初始化应该跳过', async () => {
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: 'gdcmconv 3.0.5', stderr: '' });

      await service.initialize();
      await service.initialize(); // 第二次

      // mkdtemp 只应该调用一次
      expect(mocks.mkdtemp).toHaveBeenCalledTimes(1);
    });

    it('应该创建临时目录', async () => {
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: 'gdcmconv 3.0.5', stderr: '' });

      await service.initialize();

      expect(mocks.mkdtemp).toHaveBeenCalledWith(
        expect.stringContaining('mdm-dicom-transcode-')
      );
    });
  });

  // ==========================================================
  // 单文件转码
  // ==========================================================

  describe('transcodeFile()', () => {
    beforeEach(async () => {
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: 'gdcmconv 3.0.5', stderr: '' });
      await service.initialize();
    });

    it('应该成功转码文件', async () => {
      mocks.stat.mockResolvedValueOnce({ mtimeMs: 1234567890, size: 156184 });
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: '', stderr: '' });
      mocks.stat.mockResolvedValueOnce({ size: 411772 });

      const result = await service.transcodeFile('/data/test.dcm');

      expect(result.transcoded).toBe(true);
      expect(result.originalPath).toBe('/data/test.dcm');
      expect(result.transcodedPath).toContain('.dcm');
      expect(result.error).toBeUndefined();
    });

    it('转码失败时应该降级返回原始路径', async () => {
      mocks.stat.mockResolvedValueOnce({ mtimeMs: 1234567890, size: 156184 });
      mocks.execFileAsync.mockRejectedValueOnce(new Error('转码命令失败'));

      const result = await service.transcodeFile('/data/test.dcm');

      expect(result.transcoded).toBe(false);
      expect(result.transcodedPath).toBe('/data/test.dcm');
      expect(result.error).toBe('转码命令失败');
    });

    it('转码输出文件为空时应该报错降级', async () => {
      mocks.stat.mockResolvedValueOnce({ mtimeMs: 1234567890, size: 156184 });
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: '', stderr: '' });
      mocks.stat.mockResolvedValueOnce({ size: 0 });

      const result = await service.transcodeFile('/data/test.dcm');

      expect(result.transcoded).toBe(false);
      expect(result.error).toBe('转码输出文件为空');
    });

    it('应该使用缓存避免重复转码', async () => {
      // 第一次转码
      mocks.stat.mockResolvedValueOnce({ mtimeMs: 1234567890, size: 156184 });
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: '', stderr: '' });
      mocks.stat.mockResolvedValueOnce({ size: 411772 });

      const result1 = await service.transcodeFile('/data/test.dcm');
      expect(result1.transcoded).toBe(true);

      // 第二次：使用缓存
      mocks.stat.mockResolvedValueOnce({ mtimeMs: 1234567890, size: 156184 });
      mocks.access.mockResolvedValueOnce(undefined);

      const result2 = await service.transcodeFile('/data/test.dcm');
      expect(result2.transcoded).toBe(true);
      expect(result2.transcodedPath).toBe(result1.transcodedPath);
    });

    it('缓存文件不存在时应该重新转码', async () => {
      // 第一次转码
      mocks.stat.mockResolvedValueOnce({ mtimeMs: 1234567890, size: 156184 });
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: '', stderr: '' });
      mocks.stat.mockResolvedValueOnce({ size: 411772 });

      await service.transcodeFile('/data/test.dcm');

      // 第二次：缓存文件不存在
      mocks.stat.mockResolvedValueOnce({ mtimeMs: 1234567890, size: 156184 });
      mocks.access.mockRejectedValueOnce(new Error('ENOENT'));
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: '', stderr: '' });
      mocks.stat.mockResolvedValueOnce({ size: 411772 });

      const result2 = await service.transcodeFile('/data/test.dcm');
      expect(result2.transcoded).toBe(true);
    });
  });

  // ==========================================================
  // 无工具可用时的行为
  // ==========================================================

  describe('无工具可用时', () => {
    beforeEach(async () => {
      mocks.execFileAsync.mockRejectedValueOnce(new Error('not found'));
      mocks.execFileAsync.mockRejectedValueOnce(new Error('not found'));
      await service.initialize();
    });

    it('transcodeFile 应该返回原始路径', async () => {
      const result = await service.transcodeFile('/data/test.dcm');

      expect(result.transcoded).toBe(false);
      expect(result.transcodedPath).toBe('/data/test.dcm');
      expect(result.error).toBe('无可用转码工具');
    });

    it('transcodeBatch 应该返回所有原始路径', async () => {
      const paths = ['/data/a.dcm', '/data/b.dcm', '/data/c.dcm'];
      const result = await service.transcodeBatch(paths);

      expect(result.transcodedPaths).toEqual(paths);
      expect(result.stats.total).toBe(3);
      expect(result.stats.skipped).toBe(3);
      expect(result.stats.transcoded).toBe(0);
      expect(result.stats.failed).toBe(0);
    });
  });

  // ==========================================================
  // 批量转码
  // ==========================================================

  describe('transcodeBatch()', () => {
    beforeEach(async () => {
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: 'gdcmconv 3.0.5', stderr: '' });
      await service.initialize();
    });

    it('应该批量转码多个文件', async () => {
      const paths = ['/data/a.dcm', '/data/b.dcm', '/data/c.dcm'];

      for (let i = 0; i < paths.length; i++) {
        mocks.stat.mockResolvedValueOnce({ mtimeMs: 1000 + i, size: 100 + i });
        mocks.execFileAsync.mockResolvedValueOnce({ stdout: '', stderr: '' });
        mocks.stat.mockResolvedValueOnce({ size: 400 + i });
      }

      const result = await service.transcodeBatch(paths);

      expect(result.transcodedPaths).toHaveLength(3);
      expect(result.stats.total).toBe(3);
      expect(result.stats.transcoded).toBe(3);
      expect(result.stats.skipped).toBe(0);
      expect(result.stats.failed).toBe(0);
      expect(result.stats.elapsed).toBeGreaterThanOrEqual(0);
    });

    it('空数组应该返回空结果', async () => {
      const result = await service.transcodeBatch([]);

      expect(result.transcodedPaths).toEqual([]);
      expect(result.stats.total).toBe(0);
    });

    it('部分失败时应该正确统计', async () => {
      const paths = ['/data/ok.dcm', '/data/fail.dcm'];

      // 第一个文件成功
      mocks.stat.mockResolvedValueOnce({ mtimeMs: 1000, size: 100 });
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: '', stderr: '' });
      mocks.stat.mockResolvedValueOnce({ size: 400 });

      // 第二个文件失败
      mocks.stat.mockResolvedValueOnce({ mtimeMs: 2000, size: 200 });
      mocks.execFileAsync.mockRejectedValueOnce(new Error('转码失败'));

      const result = await service.transcodeBatch(paths);

      expect(result.stats.total).toBe(2);
      expect(result.stats.transcoded).toBe(1);
      expect(result.stats.failed).toBe(1);
      expect(result.transcodedPaths[1]).toBe('/data/fail.dcm');
    });

    it('应该保持文件顺序', async () => {
      const paths = ['/data/1.dcm', '/data/2.dcm', '/data/3.dcm', '/data/4.dcm'];

      for (let i = 0; i < paths.length; i++) {
        mocks.stat.mockResolvedValueOnce({ mtimeMs: 1000 + i, size: 100 + i });
        mocks.execFileAsync.mockResolvedValueOnce({ stdout: '', stderr: '' });
        mocks.stat.mockResolvedValueOnce({ size: 400 + i });
      }

      const result = await service.transcodeBatch(paths);

      expect(result.results).toHaveLength(4);
      expect(result.results[0].originalPath).toBe('/data/1.dcm');
      expect(result.results[1].originalPath).toBe('/data/2.dcm');
      expect(result.results[2].originalPath).toBe('/data/3.dcm');
      expect(result.results[3].originalPath).toBe('/data/4.dcm');
    });
  });

  // ==========================================================
  // 清理
  // ==========================================================

  describe('cleanup()', () => {
    it('应该删除临时目录', async () => {
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: 'gdcmconv 3.0.5', stderr: '' });
      await service.initialize();

      mocks.rm.mockResolvedValue(undefined);
      await service.cleanup();

      expect(mocks.rm).toHaveBeenCalledWith(
        '/tmp/mdm-dicom-transcode-xxxxx',
        { recursive: true, force: true }
      );
    });

    it('清理失败不应该抛出异常', async () => {
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: 'gdcmconv 3.0.5', stderr: '' });
      await service.initialize();

      mocks.rm.mockRejectedValue(new Error('EPERM'));

      await expect(service.cleanup()).resolves.not.toThrow();
    });

    it('未初始化时清理不应该报错', async () => {
      await expect(service.cleanup()).resolves.not.toThrow();
    });

    it('清理后 isReady 应该返回 false', async () => {
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: 'gdcmconv 3.0.5', stderr: '' });
      await service.initialize();
      expect(service.isReady()).toBe(true);

      mocks.rm.mockResolvedValue(undefined);
      await service.cleanup();
      expect(service.isReady()).toBe(false);
    });
  });

  // ==========================================================
  // 自动初始化
  // ==========================================================

  describe('自动初始化 (ensureInitialized)', () => {
    it('transcodeFile 在未初始化时应该自动初始化', async () => {
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: 'gdcmconv 3.0.5', stderr: '' });
      mocks.stat.mockResolvedValueOnce({ mtimeMs: 1234567890, size: 156184 });
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: '', stderr: '' });
      mocks.stat.mockResolvedValueOnce({ size: 411772 });

      const result = await service.transcodeFile('/data/test.dcm');

      expect(service.isReady()).toBe(true);
      expect(result.transcoded).toBe(true);
    });

    it('transcodeBatch 在未初始化时应该自动初始化', async () => {
      mocks.execFileAsync.mockRejectedValueOnce(new Error('not found'));
      mocks.execFileAsync.mockRejectedValueOnce(new Error('not found'));

      const result = await service.transcodeBatch(['/data/test.dcm']);

      expect(result.stats.skipped).toBe(1);
    });
  });

  // ==========================================================
  // DCMTK 工具的使用
  // ==========================================================

  describe('dcmdjpeg 作为后备工具', () => {
    it('应该使用 dcmdjpeg 命令执行转码', async () => {
      mocks.execFileAsync.mockRejectedValueOnce(new Error('not found'));
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: 'dcmdjpeg v3.6.4', stderr: '' });
      await service.initialize();

      expect(service.getAvailableTool()).toBe('dcmdjpeg');

      mocks.stat.mockResolvedValueOnce({ mtimeMs: 1234567890, size: 156184 });
      mocks.execFileAsync.mockResolvedValueOnce({ stdout: '', stderr: '' });
      mocks.stat.mockResolvedValueOnce({ size: 411772 });

      const result = await service.transcodeFile('/data/test.dcm');
      expect(result.transcoded).toBe(true);
    });
  });
});
