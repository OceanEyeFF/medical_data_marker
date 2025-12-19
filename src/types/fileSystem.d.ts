/**
 * 文件系统操作相关类型定义
 * 用于删除病例目录功能
 */

/**
 * 删除进度接口
 * 用于实时报告删除操作的进度状态
 */
interface DeleteProgress {
  /** 总文件数 */
  total: number;

  /** 已删除文件数 */
  deleted: number;

  /** 当前正在删除的文件名 */
  currentFile: string;

  /** 完成百分比 (0-100) */
  percentage: number;

  /** 当前阶段 */
  phase: 'scanning' | 'deleting' | 'cleanup';

  /** 删除速度（文件/秒） */
  speed?: number;

  /** 预计剩余时间（秒） */
  estimatedTime?: number;
}

/**
 * 删除结果接口
 * 包含删除操作的最终结果信息
 */
interface DeleteResult {
  /** 操作是否成功 */
  success: boolean;

  /** 被删除的目录路径 */
  deletedPath: string;

  /** 删除的文件总数 */
  deletedCount: number;

  /** 操作耗时（毫秒） */
  duration: number;

  /** 错误信息（如果失败） */
  error?: string;

  /** 删除失败的文件列表（文件名） */
  failedFiles?: string[];
}

/**
 * 病例信息接口
 * 用于删除确认对话框显示病例详细信息
 */
interface CaseInfo {
  /** 病例目录绝对路径 */
  path: string;

  /** 病例ID（目录名） */
  caseId: string;

  /** 模态类型 (CT, MR, DX 等) */
  modalityType: string;

  /** 目录中的文件总数 */
  fileCount: number;

  /** 是否存在标注文件 (annotation.json) */
  hasAnnotation: boolean;

  /** 目录总大小（字节） */
  size: number;

  /** 标注文件路径（如果存在） */
  annotationPath?: string;

  /** 目录创建时间 */
  createdAt?: Date;

  /** 目录最后修改时间 */
  modifiedAt?: Date;
}

export type { DeleteProgress, DeleteResult, CaseInfo };
