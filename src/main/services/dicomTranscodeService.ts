/**
 * DICOM 转码服务
 *
 * 使用 GDCM/DCMTK 原生工具将厂商私有 DICOM 文件转码为标准格式，
 * 解决 Philips MR 等私有标签导致 dicomParser 崩溃的问题。
 *
 * 架构定位: 输入驱动层 — 在 dicomParser 解析前"驯服"非标准数据
 * 转码目标: Explicit VR Little Endian (1.2.840.10008.1.2.1)
 */

import { execFile } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import * as crypto from 'crypto';

const execFileAsync = promisify(execFile);

// ============================================================
// 类型定义
// ============================================================

/** 单文件转码结果 */
export interface TranscodeResult {
  /** 原始文件路径 */
  originalPath: string;
  /** 转码后文件路径（如果跳过转码则与 originalPath 相同） */
  transcodedPath: string;
  /** 是否执行了转码 */
  transcoded: boolean;
  /** 如果转码失败，记录错误信息 */
  error?: string;
}

/** 批量转码统计信息 */
export interface TranscodeStats {
  /** 总文件数 */
  total: number;
  /** 成功转码数 */
  transcoded: number;
  /** 跳过数（标准格式无需转码） */
  skipped: number;
  /** 失败数 */
  failed: number;
  /** 总耗时（毫秒） */
  elapsed: number;
}

/** 批量转码结果 */
export interface TranscodeBatchResult {
  /** 转码后的文件路径列表（保持原始顺序） */
  transcodedPaths: string[];
  /** 各文件详细结果 */
  results: TranscodeResult[];
  /** 统计信息 */
  stats: TranscodeStats;
}

/** 可用的转码工具 */
type TranscodeTool = 'gdcmconv' | 'dcmdjpeg' | null;

// ============================================================
// 常量
// ============================================================

/** 最大并发转码数 */
const MAX_CONCURRENCY = 6;

/** 转码命令超时时间（毫秒） */
const TRANSCODE_TIMEOUT = 30_000;

/** 临时目录前缀 */
const TEMP_DIR_PREFIX = 'mdm-dicom-transcode-';

// ============================================================
// DicomTranscodeService
// ============================================================

export class DicomTranscodeService {
  /** 转码输出临时目录 */
  private tempDir: string | null = null;

  /** 转码缓存: 原始文件 MD5 → 转码后路径 */
  private cache: Map<string, string> = new Map();

  /** 检测到的可用转码工具 */
  private availableTool: TranscodeTool = null;

  /** 打包的 gdcmconv 二进制完整路径（null 表示使用系统 PATH） */
  private bundledToolPath: string | null = null;

  /** 打包的 GDCM 库目录（用于设置 LD_LIBRARY_PATH） */
  private bundledLibDir: string | null = null;

  /** 是否已初始化 */
  private initialized = false;

  // ----------------------------------------------------------
  // 生命周期
  // ----------------------------------------------------------

  /**
   * 初始化服务：检测工具可用性、创建临时目录
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    // 1. 检测可用工具（优先打包的 GDCM → 系统 GDCM → 系统 DCMTK）
    this.availableTool = await this.detectAvailableTool();

    if (!this.availableTool) {
      console.warn('[DicomTranscode] ⚠️ 未检测到 GDCM 或 DCMTK，转码功能不可用');
    } else {
      const source = this.bundledToolPath ? '打包' : '系统';
      console.log(`[DicomTranscode] ✅ 使用转码工具: ${this.availableTool} (${source})`);
    }

    // 2. 创建临时目录
    this.tempDir = await fs.mkdtemp(path.join(os.tmpdir(), TEMP_DIR_PREFIX));
    console.log(`[DicomTranscode] 📁 临时目录: ${this.tempDir}`);

    this.initialized = true;
  }

  /**
   * 清理临时文件和缓存
   */
  async cleanup(): Promise<void> {
    if (this.tempDir) {
      try {
        await fs.rm(this.tempDir, { recursive: true, force: true });
        console.log(`[DicomTranscode] 🧹 已清理临时目录: ${this.tempDir}`);
      } catch (err) {
        console.warn(`[DicomTranscode] ⚠️ 清理临时目录失败:`, err);
      }
      this.tempDir = null;
    }
    this.cache.clear();
    this.bundledToolPath = null;
    this.bundledLibDir = null;
    this.initialized = false;
  }

  /**
   * 获取当前可用的转码工具名称（用于状态检查/测试）
   */
  getAvailableTool(): TranscodeTool {
    return this.availableTool;
  }

  /**
   * 服务是否已就绪
   */
  isReady(): boolean {
    return this.initialized && this.availableTool !== null;
  }

  // ----------------------------------------------------------
  // 核心方法
  // ----------------------------------------------------------

  /**
   * 批量转码 DICOM 文件
   *
   * 使用策略1（简单粗暴）：所有文件都经过转码
   * - 标准文件经过转码后仍然是标准格式，不影响质量
   * - 私有标签文件经过转码后变为标准格式，解决崩溃问题
   *
   * @param filePaths 原始 DICOM 文件路径列表
   * @returns 转码结果（包含转码后路径列表）
   */
  async transcodeBatch(filePaths: string[]): Promise<TranscodeBatchResult> {
    await this.ensureInitialized();
    const startTime = Date.now();

    // 如果没有可用工具，直接返回原始路径
    if (!this.availableTool) {
      console.warn('[DicomTranscode] ⚠️ 无可用转码工具，跳过转码');
      return this.createSkipResult(filePaths, Date.now() - startTime);
    }

    console.log(`[DicomTranscode] 🔄 开始批量转码 ${filePaths.length} 个文件...`);

    // 控制并发的批量转码
    const results: TranscodeResult[] = [];
    const batches = this.chunkArray(filePaths, MAX_CONCURRENCY);

    for (const batch of batches) {
      const batchResults = await Promise.all(
        batch.map(fp => this.transcodeFile(fp))
      );
      results.push(...batchResults);
    }

    const elapsed = Date.now() - startTime;
    const stats = this.calculateStats(results, elapsed);

    console.log(
      `[DicomTranscode] ✅ 批量转码完成: ` +
      `${stats.transcoded} 转码 / ${stats.skipped} 跳过 / ${stats.failed} 失败, ` +
      `耗时 ${elapsed}ms`
    );

    return {
      transcodedPaths: results.map(r => r.transcodedPath),
      results,
      stats,
    };
  }

  /**
   * 单文件转码
   *
   * @param filePath 原始 DICOM 文件路径
   * @returns 转码结果
   */
  async transcodeFile(filePath: string): Promise<TranscodeResult> {
    await this.ensureInitialized();

    // 1. 检查缓存
    const cacheKey = await this.computeFileHash(filePath);
    const cached = this.cache.get(cacheKey);
    if (cached) {
      // 验证缓存文件仍然存在
      try {
        await fs.access(cached);
        return {
          originalPath: filePath,
          transcodedPath: cached,
          transcoded: true,
        };
      } catch {
        // 缓存文件不存在了，继续转码
        this.cache.delete(cacheKey);
      }
    }

    // 2. 如果没有可用工具，返回原始路径
    if (!this.availableTool) {
      return {
        originalPath: filePath,
        transcodedPath: filePath,
        transcoded: false,
        error: '无可用转码工具',
      };
    }

    // 3. 生成输出路径
    const outputPath = this.generateOutputPath(filePath);

    // 4. 执行转码
    try {
      await this.executeTranscode(filePath, outputPath);

      // 5. 验证输出文件
      const stat = await fs.stat(outputPath);
      if (stat.size === 0) {
        throw new Error('转码输出文件为空');
      }

      // 6. 更新缓存
      this.cache.set(cacheKey, outputPath);

      return {
        originalPath: filePath,
        transcodedPath: outputPath,
        transcoded: true,
      };
    } catch (err: any) {
      console.warn(`[DicomTranscode] ⚠️ 转码失败 (${path.basename(filePath)}): ${err.message}`);
      // 转码失败时降级使用原始文件
      return {
        originalPath: filePath,
        transcodedPath: filePath,
        transcoded: false,
        error: err.message,
      };
    }
  }

  // ----------------------------------------------------------
  // 内部方法
  // ----------------------------------------------------------

  /**
   * 确保服务已初始化
   */
  private async ensureInitialized(): Promise<void> {
    if (!this.initialized) {
      await this.initialize();
    }
  }

  /**
   * 检测系统中可用的转码工具
   * 优先级: gdcmconv > dcmdjpeg
   */
  /**
   * 获取打包的 gdcmconv 二进制路径
   *
   * 查找顺序:
   *   1. Electron 打包后: process.resourcesPath/bin/gdcmconv
   *   2. 开发模式: 项目根目录/resources/bin/<platform>/gdcmconv
   *
   * @returns gdcmconv 完整路径, 如果未找到则返回 null
   */
  private async getBundledGdcmPath(): Promise<string | null> {
    const platform = process.platform === 'win32' ? 'win32' : process.platform;
    const arch = process.arch === 'x64' ? 'x64' : process.arch;
    const platformDir = `${platform}-${arch}`;
    const exeName = process.platform === 'win32' ? 'gdcmconv.exe' : 'gdcmconv';

    // 候选路径列表
    const candidates: string[] = [];

    // 1. Electron 打包后路径 (extraResources → process.resourcesPath/bin/)
    if (process.resourcesPath) {
      candidates.push(path.join(process.resourcesPath, 'bin', exeName));
    }

    // 2. 开发模式 — 从项目 resources/ 目录加载
    //    main process 入口在 src/main/index.ts, __dirname 指向 dist/main/
    //    项目根目录 = __dirname/../../
    const devRoot = path.resolve(__dirname, '..', '..');
    candidates.push(path.join(devRoot, 'resources', 'bin', platformDir, exeName));

    // 3. 另一种开发模式路径（以防 __dirname 结构不同）
    candidates.push(path.join(process.cwd(), 'resources', 'bin', platformDir, exeName));

    for (const candidate of candidates) {
      try {
        await fs.access(candidate);
        return candidate;
      } catch {
        // 此候选路径不存在，继续尝试下一个
      }
    }

    return null;
  }

  /**
   * 创建包含库搜索路径的环境变量
   * 用于让打包的 gdcmconv 找到同目录下的 .so/.dylib 文件
   */
  private createToolEnv(libDir: string): NodeJS.ProcessEnv {
    const env = { ...process.env };
    if (process.platform === 'darwin') {
      // macOS: DYLD_LIBRARY_PATH
      env.DYLD_LIBRARY_PATH = libDir + (env.DYLD_LIBRARY_PATH ? `:${env.DYLD_LIBRARY_PATH}` : '');
    } else {
      // Linux: LD_LIBRARY_PATH
      env.LD_LIBRARY_PATH = libDir + (env.LD_LIBRARY_PATH ? `:${env.LD_LIBRARY_PATH}` : '');
    }
    return env;
  }

  private async detectAvailableTool(): Promise<TranscodeTool> {
    // 第一优先: 检测打包的 GDCM 二进制（开箱即用）
    const bundledPath = await this.getBundledGdcmPath();
    if (bundledPath) {
      try {
        const libDir = path.join(path.dirname(bundledPath), 'lib');
        const env = this.createToolEnv(libDir);
        await execFileAsync(bundledPath, ['--version'], { timeout: 5000, env });
        this.bundledToolPath = bundledPath;
        this.bundledLibDir = libDir;
        console.log(`[DicomTranscode] 📦 使用打包的 gdcmconv: ${bundledPath}`);
        return 'gdcmconv';
      } catch {
        console.warn(`[DicomTranscode] ⚠️ 打包的 gdcmconv 不可用: ${bundledPath}`);
      }
    }

    // 第二优先: 检测系统安装的 GDCM
    try {
      await execFileAsync('gdcmconv', ['--version'], { timeout: 5000 });
      this.bundledToolPath = null;
      this.bundledLibDir = null;
      return 'gdcmconv';
    } catch {
      // gdcmconv 不可用
    }

    // 第三优先: 检测系统安装的 DCMTK
    try {
      await execFileAsync('dcmdjpeg', ['--version'], { timeout: 5000 });
      this.bundledToolPath = null;
      this.bundledLibDir = null;
      return 'dcmdjpeg';
    } catch {
      // dcmdjpeg 也不可用
    }

    return null;
  }

  /**
   * 执行实际的转码命令
   */
  private async executeTranscode(inputPath: string, outputPath: string): Promise<void> {
    const execOptions: { timeout: number; env?: NodeJS.ProcessEnv } = {
      timeout: TRANSCODE_TIMEOUT,
    };

    if (this.availableTool === 'gdcmconv') {
      // 如果使用打包的二进制，需要设置库搜索路径
      const gdcmPath = this.bundledToolPath || 'gdcmconv';
      if (this.bundledLibDir) {
        execOptions.env = this.createToolEnv(this.bundledLibDir);
      }
      // GDCM: --raw 将任意 Transfer Syntax 解压为原始格式 (Explicit VR Little Endian)
      await execFileAsync(gdcmPath, ['--raw', inputPath, outputPath], execOptions);
    } else if (this.availableTool === 'dcmdjpeg') {
      // DCMTK: 解压 JPEG 压缩（始终使用系统 PATH）
      await execFileAsync('dcmdjpeg', [inputPath, outputPath], execOptions);
    } else {
      throw new Error('无可用转码工具');
    }
  }

  /**
   * 计算文件 MD5 哈希（用于缓存键）
   * 使用文件路径 + 修改时间 + 大小作为快速哈希，避免读取大文件
   */
  private async computeFileHash(filePath: string): Promise<string> {
    try {
      const stat = await fs.stat(filePath);
      const key = `${filePath}|${stat.mtimeMs}|${stat.size}`;
      return crypto.createHash('md5').update(key).digest('hex');
    } catch {
      // 如果 stat 失败，使用路径本身
      return crypto.createHash('md5').update(filePath).digest('hex');
    }
  }

  /**
   * 生成转码输出文件路径
   */
  private generateOutputPath(inputPath: string): string {
    const basename = path.basename(inputPath, path.extname(inputPath));
    const hash = crypto.createHash('md5').update(inputPath).digest('hex').substring(0, 8);
    return path.join(this.tempDir!, `${basename}_${hash}.dcm`);
  }

  /**
   * 创建跳过转码的结果（工具不可用时）
   */
  private createSkipResult(filePaths: string[], elapsed: number): TranscodeBatchResult {
    const results: TranscodeResult[] = filePaths.map(fp => ({
      originalPath: fp,
      transcodedPath: fp,
      transcoded: false,
    }));

    return {
      transcodedPaths: filePaths,
      results,
      stats: {
        total: filePaths.length,
        transcoded: 0,
        skipped: filePaths.length,
        failed: 0,
        elapsed,
      },
    };
  }

  /**
   * 计算批量转码统计信息
   */
  private calculateStats(results: TranscodeResult[], elapsed: number): TranscodeStats {
    return {
      total: results.length,
      transcoded: results.filter(r => r.transcoded && !r.error).length,
      skipped: results.filter(r => !r.transcoded && !r.error).length,
      failed: results.filter(r => !!r.error).length,
      elapsed,
    };
  }

  /**
   * 将数组分割为指定大小的块（用于并发控制）
   */
  private chunkArray<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }
}

/** 单例实例 */
export const dicomTranscodeService = new DicomTranscodeService();
