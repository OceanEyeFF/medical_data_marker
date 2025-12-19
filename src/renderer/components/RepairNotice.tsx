/**
 * JSON语法修复状态通知组件
 * 显示损坏JSON文件被自动修复的提示信息 (阶段5新增)
 */

import React, { useState, useEffect, useCallback } from 'react';

/**
 * 修复方法类型
 */
export type RepairMethod = 'jsonrepair' | 'backup' | 'regex' | 'reset' | 'none';

/**
 * 修复尝试记录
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
 * 修复信息接口
 */
export interface RepairInfo {
  /** 是否进行了修复 */
  wasRepaired: boolean;

  /** 最终使用的修复方法 */
  method: RepairMethod;

  /** 所有修复尝试记录 */
  attempts: RepairAttempt[];

  /** 损坏文件保存路径（如果无法修复） */
  corruptedFilePath?: string;

  /** 用户可读的修复消息 */
  message: string;

  /** 修复时间戳 */
  timestamp: Date;
}

export interface RepairNoticeProps {
  /** 修复信息 */
  repairInfo: RepairInfo | null;

  /** 关闭回调 */
  onDismiss?: () => void;

  /** 是否可关闭 */
  dismissible?: boolean;

  /** 显示详情回调 */
  onShowDetails?: () => void;

  /** 组件样式类名 */
  className?: string;
}

/**
 * 修复方法名称本地化映射
 */
const METHOD_NAME_MAP: Record<RepairMethod, string> = {
  jsonrepair: 'jsonrepair库修复',
  backup: '备份文件恢复',
  regex: '正则表达式提取',
  reset: '重置为空模板',
  none: '无法修复'
};

/**
 * 修复方法图标映射
 */
const METHOD_ICON_MAP: Record<RepairMethod, string> = {
  jsonrepair: '🔧',
  backup: '📦',
  regex: '🔍',
  reset: '🆕',
  none: '❌'
};

/**
 * 获取修复方法的本地化名称
 */
const getMethodDisplayName = (method: RepairMethod): string => {
  return METHOD_NAME_MAP[method] || method;
};

/**
 * 获取修复方法的图标
 */
const getMethodIcon = (method: RepairMethod): string => {
  return METHOD_ICON_MAP[method] || '📄';
};

/**
 * JSON语法修复状态通知组件
 */
const RepairNotice: React.FC<RepairNoticeProps> = ({
  repairInfo,
  onDismiss,
  dismissible = true,
  onShowDetails,
  className = ''
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isVisible, setIsVisible] = useState(true);

  // 当修复信息变化时重新显示
  useEffect(() => {
    if (repairInfo && (repairInfo.wasRepaired || repairInfo.corruptedFilePath)) {
      setIsVisible(true);
      setIsExpanded(false);
    }
  }, [repairInfo]);

  // 处理关闭
  const handleDismiss = useCallback(() => {
    setIsVisible(false);
    onDismiss?.();
  }, [onDismiss]);

  // 切换展开状态
  const toggleExpanded = useCallback(() => {
    setIsExpanded(prev => !prev);
  }, []);

  // 无修复信息或不需要显示时返回null
  if (!repairInfo || (!repairInfo.wasRepaired && !repairInfo.corruptedFilePath) || !isVisible) {
    return null;
  }

  // 根据修复状态确定通知级别
  const isRepairSuccess = repairInfo.wasRepaired;
  const hasCorruptedFile = !!repairInfo.corruptedFilePath;
  const isRegexExtract = repairInfo.method === 'regex';

  // 确定通知样式
  let noticeLevel: 'success' | 'warning' | 'error';
  if (!isRepairSuccess) {
    noticeLevel = 'error';
  } else if (isRegexExtract) {
    noticeLevel = 'warning';  // 正则提取可能丢失部分数据
  } else {
    noticeLevel = 'success';
  }

  const levelStyles = {
    success: {
      bg: 'bg-emerald-50',
      border: 'border-emerald-200',
      icon: '✅',
      iconColor: 'text-emerald-600',
      titleColor: 'text-emerald-800',
      textColor: 'text-emerald-700'
    },
    warning: {
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      icon: '⚠️',
      iconColor: 'text-amber-600',
      titleColor: 'text-amber-800',
      textColor: 'text-amber-700'
    },
    error: {
      bg: 'bg-red-50',
      border: 'border-red-200',
      icon: '❌',
      iconColor: 'text-red-600',
      titleColor: 'text-red-800',
      textColor: 'text-red-700'
    }
  };

  const styles = levelStyles[noticeLevel];

  // 生成标题文本
  const titleText = isRepairSuccess
    ? 'JSON语法错误已自动修复'
    : 'JSON文件修复失败';

  // 生成描述文本
  const descriptionText = isRepairSuccess
    ? `使用${getMethodDisplayName(repairInfo.method)}成功恢复数据`
    : '原始损坏文件已保存，请手动检查';

  return (
    <div className={`repair-notice ${styles.bg} ${styles.border} border rounded-lg p-3 mb-4 ${className}`}>
      {/* 主要信息行 */}
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-2 flex-1">
          <span className={`text-lg ${styles.iconColor}`}>{styles.icon}</span>
          <div className="flex-1 min-w-0">
            <h4 className={`text-sm font-medium ${styles.titleColor}`}>
              {titleText}
            </h4>
            <p className={`text-xs ${styles.textColor} mt-1`}>
              {descriptionText}
            </p>
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="flex items-center gap-2 ml-2">
          <button
            type="button"
            onClick={toggleExpanded}
            className={`text-xs ${styles.textColor} hover:underline focus:outline-none`}
          >
            {isExpanded ? '收起' : '详情'}
          </button>
          {dismissible && (
            <button
              type="button"
              onClick={handleDismiss}
              className={`${styles.textColor} hover:opacity-70 focus:outline-none p-1`}
              title="关闭提示"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* 展开的详细信息 */}
      {isExpanded && (
        <div className={`mt-3 pt-3 border-t ${styles.border}`}>
          {/* 修复消息 */}
          <div className="mb-3">
            <h5 className={`text-xs font-medium ${styles.titleColor} mb-2`}>
              修复消息：
            </h5>
            <p className={`text-xs ${styles.textColor}`}>
              {repairInfo.message}
            </p>
          </div>

          {/* 修复尝试记录 */}
          <div className="mb-3">
            <h5 className={`text-xs font-medium ${styles.titleColor} mb-2`}>
              修复尝试记录：
            </h5>
            <div className="space-y-1">
              {repairInfo.attempts.map((attempt, index) => (
                <div
                  key={index}
                  className={`text-xs flex items-center gap-2 ${
                    attempt.success ? 'text-emerald-600' : 'text-gray-500'
                  }`}
                >
                  <span className="w-4 h-4 flex items-center justify-center">
                    {attempt.success ? '✓' : '✗'}
                  </span>
                  <span className="font-medium">
                    {getMethodIcon(attempt.method)} {getMethodDisplayName(attempt.method)}
                  </span>
                  {attempt.details && (
                    <>
                      <span className="text-gray-400">-</span>
                      <span className="text-gray-600">{attempt.details}</span>
                    </>
                  )}
                  {attempt.error && (
                    <>
                      <span className="text-gray-400">-</span>
                      <span className="text-red-500">{attempt.error}</span>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 最终使用的修复方法 */}
          {isRepairSuccess && (
            <div className={`mb-3 text-xs ${styles.textColor}`}>
              <span className="font-medium">最终修复方法：</span>
              <span className="ml-1">
                {getMethodIcon(repairInfo.method)} {getMethodDisplayName(repairInfo.method)}
              </span>
            </div>
          )}

          {/* 损坏文件路径 */}
          {hasCorruptedFile && (
            <div className={`text-xs ${styles.textColor}`}>
              <span className="font-medium">损坏文件已保存至：</span>
              <code className="ml-1 px-1 py-0.5 bg-white/50 rounded text-xs break-all">
                {repairInfo.corruptedFilePath}
              </code>
            </div>
          )}

          {/* 修复时间 */}
          <div className={`mt-2 text-xs ${styles.textColor}`}>
            <span className="font-medium">修复时间：</span>
            <span className="ml-1">
              {new Date(repairInfo.timestamp).toLocaleString('zh-CN')}
            </span>
          </div>

          {/* 查看详情按钮 */}
          {onShowDetails && (
            <button
              type="button"
              onClick={onShowDetails}
              className={`mt-3 w-full text-xs ${styles.textColor} border ${styles.border} rounded px-3 py-1.5 hover:bg-white/50 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1`}
            >
              查看完整修复日志
            </button>
          )}
        </div>
      )}

      {/* 需要注意的提示（正则提取情况） */}
      {isRegexExtract && !isExpanded && (
        <div className="mt-2 text-xs text-amber-600 flex items-center gap-1">
          <span>💡</span>
          <span>使用正则提取恢复，部分数据可能丢失，建议检查并补充内容</span>
        </div>
      )}

      {/* 修复失败的提示 */}
      {!isRepairSuccess && !isExpanded && (
        <div className="mt-2 text-xs text-red-600 flex items-center gap-1">
          <span>⚠️</span>
          <span>所有修复方法都失败，请手动处理损坏文件</span>
        </div>
      )}
    </div>
  );
};

export default RepairNotice;
