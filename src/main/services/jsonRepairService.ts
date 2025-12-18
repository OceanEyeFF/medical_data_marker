/**
 * JSON修复服务
 * 提供损坏JSON文件的多级修复策略
 */

import fs from 'fs/promises';
import path from 'path';
import { jsonrepair } from 'jsonrepair';

// =============================================================================
// 类型定义
// =============================================================================

/**
 * 修复方法类型
 */
export type RepairMethod = 'jsonrepair' | 'backup' | 'regex' | 'reset' | 'none';

/**
 * 单次修复尝试的记录
 */
export interface RepairAttempt {
  /** 使用的修复方法 */
  method: RepairMethod;
  /** 是否成功 */
  success: boolean;
  /** 错误信息（如果失败） */
  error?: string;
  /** 尝试时间 */
  timestamp: Date;
  /** 修复的详细信息 */
  details?: string;
}

/**
 * 修复结果
 */
export interface RepairResult {
  /** 是否成功修复 */
  success: boolean;
  /** 修复后的数据（如果成功） */
  data: any | null;
  /** 最终使用的修复方法 */
  method: RepairMethod;
  /** 所有修复尝试的记录 */
  attempts: RepairAttempt[];
  /** 损坏文件的备份路径（如果被重命名） */
  corruptedFilePath?: string;
  /** 用户可读的消息 */
  message: string;
}

// =============================================================================
// 核心服务类
// =============================================================================

/**
 * JSON修复服务
 * 实现四级修复链：jsonrepair → 备份恢复 → 正则提取 → 重置
 */
export class JsonRepairService {
  /**
   * 尝试修复损坏的JSON内容
   * @param content 损坏的文件内容
   * @param casePath 病例目录路径
   * @param annotationFilePath annotation.json的完整路径
   * @returns 修复结果
   */
  async attemptRepair(
    content: string,
    casePath: string,
    annotationFilePath: string
  ): Promise<RepairResult> {
    const attempts: RepairAttempt[] = [];

    // Level 1: 尝试使用 jsonrepair 库修复
    console.log('🔧 尝试 Level 1: jsonrepair 库修复...');
    const repairResult = this.tryJsonRepair(content);
    attempts.push(repairResult.attempt);

    if (repairResult.success && repairResult.data) {
      console.log('✅ jsonrepair 修复成功');
      return {
        success: true,
        data: repairResult.data,
        method: 'jsonrepair',
        attempts,
        message: 'JSON语法错误已使用 jsonrepair 库自动修复'
      };
    }

    // Level 2: 尝试从备份恢复
    console.log('🔧 尝试 Level 2: 从备份恢复...');
    const backupResult = await this.tryBackupRecovery(casePath);
    attempts.push(backupResult.attempt);

    if (backupResult.success && backupResult.data) {
      console.log('✅ 从备份恢复成功');
      return {
        success: true,
        data: backupResult.data,
        method: 'backup',
        attempts,
        message: '已从最近的备份文件恢复数据'
      };
    }

    // Level 3: 尝试正则提取关键字段
    console.log('🔧 尝试 Level 3: 正则提取关键字段...');
    const regexResult = this.tryRegexExtract(content, casePath);
    attempts.push(regexResult.attempt);

    if (regexResult.success && regexResult.data) {
      console.log('✅ 正则提取成功');
      return {
        success: true,
        data: regexResult.data,
        method: 'regex',
        attempts,
        message: '已从损坏内容中提取关键字段并重建标注数据'
      };
    }

    // Level 4: 所有方法都失败，保留损坏文件并创建空模板
    console.log('⚠️ 所有修复方法都失败，执行 Level 4: 保留损坏文件...');
    const resetResult = await this.handleUnrecoverable(
      content,
      casePath,
      annotationFilePath
    );

    attempts.push({
      method: 'reset',
      success: true,
      timestamp: new Date(),
      details: `损坏文件已保存至: ${resetResult.corruptedFilePath}`
    });

    return {
      success: false,
      data: null,
      method: 'none',
      attempts,
      corruptedFilePath: resetResult.corruptedFilePath,
      message: '文件修复失败，原始损坏文件已保存为 .corrupted 后缀'
    };
  }

  /**
   * Level 1: 使用 jsonrepair 库尝试修复
   * @param content 损坏的JSON内容
   */
  private tryJsonRepair(content: string): {
    success: boolean;
    data?: any;
    attempt: RepairAttempt;
  } {
    const timestamp = new Date();

    try {
      // 预处理：去除可能的BOM
      let cleanContent = content;
      if (cleanContent.charCodeAt(0) === 0xFEFF) {
        cleanContent = cleanContent.slice(1);
      }

      // 检查是否为空或纯空白
      if (!cleanContent || cleanContent.trim() === '') {
        return {
          success: false,
          attempt: {
            method: 'jsonrepair',
            success: false,
            error: '输入内容为空',
            timestamp
          }
        };
      }

      // 使用 jsonrepair 库修复
      const repairedJson = jsonrepair(cleanContent);
      const data = JSON.parse(repairedJson);

      // 验证修复后的结果是否为对象（annotation数据应该是对象）
      // jsonrepair可能会把随机文本包装成字符串，这不是有效的annotation
      if (data === null || typeof data !== 'object' || Array.isArray(data)) {
        return {
          success: false,
          attempt: {
            method: 'jsonrepair',
            success: false,
            error: '修复后的JSON不是有效的标注对象',
            timestamp
          }
        };
      }

      return {
        success: true,
        data,
        attempt: {
          method: 'jsonrepair',
          success: true,
          timestamp,
          details: 'JSON语法修复成功'
        }
      };
    } catch (error) {
      return {
        success: false,
        attempt: {
          method: 'jsonrepair',
          success: false,
          error: error instanceof Error ? error.message : 'jsonrepair修复失败',
          timestamp
        }
      };
    }
  }

  /**
   * Level 2: 尝试从备份恢复
   * @param casePath 病例目录路径
   */
  private async tryBackupRecovery(casePath: string): Promise<{
    success: boolean;
    data?: any;
    attempt: RepairAttempt;
  }> {
    const timestamp = new Date();
    const backupDir = path.join(casePath, 'annotation_backups');

    try {
      // 检查备份目录是否存在
      await fs.access(backupDir);

      // 读取所有备份文件
      const files = await fs.readdir(backupDir);
      const backupFiles = files
        .filter(f => f.startsWith('annotation_backup_') && f.endsWith('.json'))
        .sort()
        .reverse(); // 按时间降序，最新的在前

      if (backupFiles.length === 0) {
        return {
          success: false,
          attempt: {
            method: 'backup',
            success: false,
            error: '没有找到备份文件',
            timestamp
          }
        };
      }

      // 尝试从最新的备份恢复
      for (const backupFile of backupFiles) {
        try {
          const backupPath = path.join(backupDir, backupFile);
          const backupContent = await fs.readFile(backupPath, 'utf-8');
          const backup = JSON.parse(backupContent);

          // 验证备份格式
          if (backup.originalData) {
            return {
              success: true,
              data: backup.originalData,
              attempt: {
                method: 'backup',
                success: true,
                timestamp,
                details: `从备份文件恢复: ${backupFile}`
              }
            };
          }
        } catch {
          // 此备份文件也损坏，尝试下一个
          continue;
        }
      }

      return {
        success: false,
        attempt: {
          method: 'backup',
          success: false,
          error: '所有备份文件都无法读取',
          timestamp
        }
      };
    } catch {
      return {
        success: false,
        attempt: {
          method: 'backup',
          success: false,
          error: '备份目录不存在',
          timestamp
        }
      };
    }
  }

  /**
   * Level 3: 尝试使用正则表达式提取关键字段
   * @param content 损坏的JSON内容
   * @param casePath 病例目录路径
   */
  private tryRegexExtract(
    content: string,
    casePath: string
  ): {
    success: boolean;
    data?: any;
    attempt: RepairAttempt;
  } {
    const timestamp = new Date();

    try {
      // 尝试提取 findings 字段
      const findingsMatch = /"findings"\s*:\s*"((?:[^"\\]|\\.)*)"/i.exec(content);
      // 尝试提取 diagnosis 字段
      const diagnosisMatch = /"diagnosis"\s*:\s*"((?:[^"\\]|\\.)*)"/i.exec(content);

      // 至少需要提取到一个必填字段
      if (!findingsMatch && !diagnosisMatch) {
        return {
          success: false,
          attempt: {
            method: 'regex',
            success: false,
            error: '无法从损坏内容中提取 findings 或 diagnosis 字段',
            timestamp
          }
        };
      }

      // 尝试提取其他可选字段
      const extraInfoMatch = /"extra_info"\s*:\s*(\[[^\]]*\])/i.exec(content);
      const highValueMatch = /"high_value_images"\s*:\s*(\[[^\]]*\])/i.exec(content);
      const annotatedByMatch = /"annotatedBy"\s*:\s*"([^"]*)"/i.exec(content);

      // 构建恢复的数据
      const caseId = path.basename(casePath);
      const recoveredData = {
        id: caseId,
        path: casePath,
        findings: findingsMatch ? findingsMatch[1] : '{Need To Fill With Context}',
        diagnosis: diagnosisMatch ? diagnosisMatch[1] : '{Need To Fill With Context}',
        extra_info: extraInfoMatch ? this.safeParseArray(extraInfoMatch[1]) : [],
        high_value_images: highValueMatch ? this.safeParseArray(highValueMatch[1]) : [],
        content: {},
        createdAt: new Date(),
        updatedAt: new Date(),
        annotatedBy: annotatedByMatch ? annotatedByMatch[1] : 'recovered_user'
      };

      return {
        success: true,
        data: recoveredData,
        attempt: {
          method: 'regex',
          success: true,
          timestamp,
          details: `提取字段: findings=${!!findingsMatch}, diagnosis=${!!diagnosisMatch}`
        }
      };
    } catch (error) {
      return {
        success: false,
        attempt: {
          method: 'regex',
          success: false,
          error: error instanceof Error ? error.message : '正则提取失败',
          timestamp
        }
      };
    }
  }

  /**
   * Level 4: 处理不可恢复的情况
   * 将损坏文件重命名为 .corrupted，返回空结果
   * @param content 损坏的文件内容
   * @param casePath 病例目录路径
   * @param annotationFilePath annotation.json的完整路径
   */
  private async handleUnrecoverable(
    content: string,
    casePath: string,
    annotationFilePath: string
  ): Promise<{ corruptedFilePath: string }> {
    // 生成损坏文件的新路径
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const corruptedFileName = `annotation.json.corrupted_${timestamp}`;
    const corruptedFilePath = path.join(casePath, corruptedFileName);

    try {
      // 将损坏的内容保存到新文件
      await fs.writeFile(corruptedFilePath, content, 'utf-8');
      console.log(`📁 损坏文件已保存至: ${corruptedFilePath}`);
    } catch (error) {
      console.error('保存损坏文件失败:', error);
    }

    return { corruptedFilePath };
  }

  /**
   * 安全解析数组字符串
   * @param arrayStr 数组字符串
   */
  private safeParseArray(arrayStr: string): string[] {
    try {
      const parsed = JSON.parse(arrayStr);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
}

// 导出默认实例
export const jsonRepairService = new JsonRepairService();
