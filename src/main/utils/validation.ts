/**
 * 路径安全验证工具
 * 用于确保文件系统访问的安全性，防止路径遍历攻击
 */

import * as path from 'path';

export interface ValidationError extends Error {
  code: string;
}

/**
 * 验证路径是否安全
 * @param targetPath 目标路径
 * @param basePath 基础路径（可选）
 * @throws ValidationError 验证失败时抛出错误
 */
export function validatePath(targetPath: string, basePath?: string): void {
  if (!path.isAbsolute(targetPath)) {
    throw Object.assign(new Error('必须使用绝对路径'), { code: 'INVALID_PATH' }) as ValidationError;
  }

  const normalized = path.normalize(targetPath);

  // 检查路径遍历攻击
  if (normalized.includes('..')) {
    throw Object.assign(new Error('路径包含无效序列'), { code: 'INVALID_PATH' }) as ValidationError;
  }

  // 检查无效字符
  const invalidChars = /[<>:"\\|?*]/;
  if (invalidChars.test(targetPath)) {
    throw Object.assign(new Error('路径包含无效字符'), { code: 'INVALID_PATH' }) as ValidationError;
  }

  // 如果提供了基础路径，确保目标路径在基础路径范围内
  if (basePath) {
    const resolvedTarget = path.resolve(normalized);
    const resolvedBase = path.resolve(basePath);

    if (!resolvedTarget.startsWith(resolvedBase)) {
      throw Object.assign(
        new Error('禁止访问指定目录之外的文件'),
        { code: 'INVALID_PATH' }
      ) as ValidationError;
    }
  }
}

/**
 * 验证DICOM文件路径
 * @param filePath 文件路径
 * @throws ValidationError 验证失败时抛出错误
 */
export function validateDicomFile(filePath: string): void {
  validatePath(filePath);

  const ext = path.extname(filePath).toLowerCase();
  const allowedExtensions = ['.dcm', '.dicom'];

  if (!allowedExtensions.includes(ext)) {
    throw Object.assign(new Error('不是有效的DICOM文件格式'), { code: 'INVALID_FILE' }) as ValidationError;
  }
}
