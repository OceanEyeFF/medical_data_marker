/**
 * 删除确认对话框组件
 * 显示病例信息、警告、进度条，执行删除操作
 */

import React, { useState, useEffect, useRef } from 'react';
import type { CaseInfo, DeleteProgress, DeleteResult } from '../../types/fileSystem';

/**
 * 对话框Props
 */
export interface DeleteConfirmDialogProps {
  /** 病例信息 */
  caseInfo: CaseInfo | null;

  /** 是否显示 */
  visible: boolean;

  /** 关闭回调 */
  onClose: () => void;

  /** 删除成功回调 */
  onSuccess?: (result: DeleteResult) => void;

  /** 删除失败回调 */
  onError?: (error: string) => void;
}

/**
 * 格式化文件大小
 */
function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * 删除确认对话框组件
 *
 * 功能：
 * - 显示病例详细信息（路径、文件数、大小、标注状态）
 * - 危险操作警告提示
 * - 实时进度条（扫描、删除、清理三阶段）
 * - 异步删除执行
 * - 成功/失败回调
 *
 * 使用示例：
 * ```tsx
 * const [dialogVisible, setDialogVisible] = useState(false);
 * const [currentCaseInfo, setCurrentCaseInfo] = useState<CaseInfo | null>(null);
 *
 * <DeleteConfirmDialog
 *   caseInfo={currentCaseInfo}
 *   visible={dialogVisible}
 *   onClose={() => setDialogVisible(false)}
 *   onSuccess={(result) => {
 *     console.log('删除成功', result);
 *     refreshCaseList();
 *   }}
 *   onError={(error) => console.error('删除失败', error)}
 * />
 * ```
 */
export const DeleteConfirmDialog: React.FC<DeleteConfirmDialogProps> = ({
  caseInfo,
  visible,
  onClose,
  onSuccess,
  onError
}) => {
  // 删除状态
  const [isDeleting, setIsDeleting] = useState(false);
  const [progress, setProgress] = useState<DeleteProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ✅ 问题6：使用ref保存超时ID，用于清理
  const autoCloseTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 重置状态
  useEffect(() => {
    if (!visible) {
      setIsDeleting(false);
      setProgress(null);
      setError(null);

      // ✅ 清理超时定时器
      if (autoCloseTimerRef.current) {
        clearTimeout(autoCloseTimerRef.current);
        autoCloseTimerRef.current = null;
      }
    }
  }, [visible]);

  // ✅ 组件卸载时清理定时器
  useEffect(() => {
    return () => {
      if (autoCloseTimerRef.current) {
        clearTimeout(autoCloseTimerRef.current);
      }
    };
  }, []);

  // 如果不可见或没有病例信息，不渲染
  if (!visible || !caseInfo) return null;

  /**
   * 执行删除操作
   */
  const handleDelete = async () => {
    if (!caseInfo) return;

    setIsDeleting(true);
    setError(null);

    try {
      // 调用删除API，传入进度回调
      const result = await window.electronAPI.deleteDirectory(
        caseInfo.path,
        (progressData: DeleteProgress) => {
          setProgress(progressData);
        }
      );

      // 删除成功
      setIsDeleting(false);
      if (onSuccess) {
        onSuccess(result);
      }

      // ✅ 如果有失败文件，显示警告信息
      if (result.failedFiles && result.failedFiles.length > 0) {
        const failedCount = result.failedFiles.length;
        const failedList = result.failedFiles.slice(0, 5).join(', ');
        const moreText = failedCount > 5 ? `... 等${failedCount}个文件` : '';
        setError(`部分文件删除失败 (${failedCount}个): ${failedList}${moreText}`);

        // ✅ 问题6：使用ref保存超时ID，延迟3秒后自动关闭
        autoCloseTimerRef.current = setTimeout(() => {
          onClose();
        }, 3000);
      } else {
        onClose();
      }
    } catch (err: any) {
      // 删除失败
      setIsDeleting(false);
      const errorMessage = err?.message || '删除失败，请重试';
      setError(errorMessage);
      if (onError) {
        onError(errorMessage);
      }
    }
  };

  /**
   * 获取进度阶段文本
   */
  const getPhaseText = (phase: string): string => {
    const phaseMap: Record<string, string> = {
      'scanning': '正在扫描文件...',
      'deleting': '正在删除文件...',
      'cleanup': '正在清理目录...'
    };
    return phaseMap[phase] || '处理中...';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 overflow-hidden">
        {/* 标题栏 */}
        <div className="px-6 py-4 border-b border-gray-200 bg-red-50">
          <h3 className="text-lg font-semibold text-red-700 flex items-center gap-2">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            确认删除病例
          </h3>
        </div>

        {/* 内容区域 */}
        <div className="px-6 py-4">
          {/* 病例信息 */}
          <div className="mb-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">病例ID：</span>
              <span className="font-mono text-gray-800">{caseInfo.caseId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">模态类型：</span>
              <span className="font-medium text-gray-800">{caseInfo.modalityType}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">文件数量：</span>
              <span className="font-medium text-gray-800">{caseInfo.fileCount} 个</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">目录大小：</span>
              <span className="font-medium text-gray-800">{formatFileSize(caseInfo.size)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">标注文件：</span>
              <span className={`font-medium ${caseInfo.hasAnnotation ? 'text-orange-600' : 'text-gray-500'}`}>
                {caseInfo.hasAnnotation ? '存在（将一并删除）' : '不存在'}
              </span>
            </div>
          </div>

          {/* 路径显示 */}
          <div className="mb-4 p-3 bg-gray-50 rounded border border-gray-200">
            <p className="text-xs text-gray-600 mb-1">目录路径：</p>
            <p className="text-xs font-mono text-gray-800 break-all">
              {caseInfo.path}
            </p>
          </div>

          {/* 警告提示 */}
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm text-red-800 font-medium mb-2">
              ⚠️ 警告：此操作不可撤销！
            </p>
            <ul className="text-xs text-red-700 space-y-1 list-disc list-inside">
              <li>将永久删除此病例的所有文件</li>
              {caseInfo.hasAnnotation && <li>包括标注文件 (annotation.json)</li>}
              <li>删除后无法恢复，请谨慎操作</li>
            </ul>
          </div>

          {/* 进度条（删除中显示） */}
          {isDeleting && progress && (
            <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-blue-800">
                  {getPhaseText(progress.phase)}
                </span>
                <span className="text-sm font-medium text-blue-800">
                  {progress.percentage}%
                </span>
              </div>
              <div className="w-full bg-blue-200 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-blue-600 h-full transition-all duration-300 ease-out"
                  style={{ width: `${progress.percentage}%` }}
                />
              </div>
              {progress.currentFile && progress.phase === 'deleting' && (
                <p className="text-xs text-blue-700 mt-2 truncate">
                  当前: {progress.currentFile} ({progress.deleted}/{progress.total})
                </p>
              )}
              {/* ✅ 显示删除速度和预计时间 */}
              {progress.phase === 'deleting' && progress.speed !== undefined && progress.estimatedTime !== undefined && (
                <div className="flex justify-between items-center mt-2 text-xs text-blue-600">
                  <span>速度: {progress.speed} 文件/秒</span>
                  <span>剩余: 约 {progress.estimatedTime} 秒</span>
                </div>
              )}
            </div>
          )}

          {/* 错误提示 */}
          {error && (
            <div className="mb-4 p-3 bg-red-100 border border-red-300 rounded-lg">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}
        </div>

        {/* 按钮区域 */}
        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex justify-end gap-3">
          <button
            onClick={onClose}
            disabled={isDeleting}
            className={`
              px-4 py-2 text-sm font-medium rounded-md
              transition-colors duration-150
              ${isDeleting
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300 active:bg-gray-400'
              }
            `}
          >
            取消
          </button>
          <button
            onClick={handleDelete}
            disabled={isDeleting}
            className={`
              px-4 py-2 text-sm font-medium rounded-md
              transition-colors duration-150
              ${isDeleting
                ? 'bg-red-300 text-white cursor-not-allowed'
                : 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800'
              }
            `}
          >
            {isDeleting ? '删除中...' : '确认删除'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteConfirmDialog;
