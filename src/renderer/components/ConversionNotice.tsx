/**
 * JSON格式转换状态通知组件
 * 显示非标准JSON文件被自动转换的提示信息
 */

import React, { useState, useEffect, useCallback } from 'react';

/**
 * 转换信息接口
 */
export interface ConversionInfo {
  /** 是否进行了转换 */
  wasConverted: boolean;

  /** 原始格式类型 */
  originalFormat: 'standard' | 'minimal' | 'invalid';

  /** 缺失的字段列表 */
  missingFields: string[];

  /** 转换后填充的字段 */
  convertedFields: Array<{
    fieldName: string;
    isDefault: boolean;
    originalValue?: any;
    convertedValue: any;
  }>;

  /** 警告信息 */
  warnings: string[];

  /** 备份文件路径 */
  backupPath?: string;

  /** 转换时间戳 */
  timestamp: Date;

  /** 检测置信度 */
  confidence: number;
}

export interface ConversionNoticeProps {
  /** 转换信息 */
  conversionInfo: ConversionInfo | null;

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
 * 字段名称本地化映射
 */
const FIELD_NAME_MAP: Record<string, string> = {
  id: '病例标识',
  path: '病例路径',
  findings: '征象描述',
  diagnosis: '诊断结论',
  extra_info: '额外信息',
  high_value_images: '高价值图像',
  content: 'JSON扩展数据',
  createdAt: '创建时间',
  updatedAt: '更新时间',
  annotatedBy: '标注医生'
};

/**
 * 获取字段的本地化名称
 */
const getFieldDisplayName = (fieldName: string): string => {
  return FIELD_NAME_MAP[fieldName] || fieldName;
};

/**
 * JSON格式转换状态通知组件
 */
const ConversionNotice: React.FC<ConversionNoticeProps> = ({
  conversionInfo,
  onDismiss,
  dismissible = true,
  onShowDetails,
  className = ''
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isVisible, setIsVisible] = useState(true);

  // 当转换信息变化时重新显示
  useEffect(() => {
    if (conversionInfo?.wasConverted) {
      setIsVisible(true);
      setIsExpanded(false);
    }
  }, [conversionInfo]);

  // 处理关闭
  const handleDismiss = useCallback(() => {
    setIsVisible(false);
    onDismiss?.();
  }, [onDismiss]);

  // 切换展开状态
  const toggleExpanded = useCallback(() => {
    setIsExpanded(prev => !prev);
  }, []);

  // 无转换信息或不需要显示时返回null
  if (!conversionInfo || !conversionInfo.wasConverted || !isVisible) {
    return null;
  }

  // 根据原始格式类型确定通知级别
  const isMinimalFormat = conversionInfo.originalFormat === 'minimal';
  const hasWarnings = conversionInfo.warnings.length > 0;
  const hasPlaceholders = conversionInfo.convertedFields.some(
    f => f.isDefault && String(f.convertedValue).includes('{Need To Fill')
  );

  // 确定通知样式
  const noticeLevel = hasPlaceholders ? 'warning' : (hasWarnings ? 'info' : 'success');

  const levelStyles = {
    success: {
      bg: 'bg-emerald-50',
      border: 'border-emerald-200',
      icon: '✅',
      iconColor: 'text-emerald-600',
      titleColor: 'text-emerald-800',
      textColor: 'text-emerald-700'
    },
    info: {
      bg: 'bg-blue-50',
      border: 'border-blue-200',
      icon: 'ℹ️',
      iconColor: 'text-blue-600',
      titleColor: 'text-blue-800',
      textColor: 'text-blue-700'
    },
    warning: {
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      icon: '⚠️',
      iconColor: 'text-amber-600',
      titleColor: 'text-amber-800',
      textColor: 'text-amber-700'
    }
  };

  const styles = levelStyles[noticeLevel];

  return (
    <div className={`conversion-notice ${styles.bg} ${styles.border} border rounded-lg p-3 mb-4 ${className}`}>
      {/* 主要信息行 */}
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-2 flex-1">
          <span className={`text-lg ${styles.iconColor}`}>{styles.icon}</span>
          <div className="flex-1 min-w-0">
            <h4 className={`text-sm font-medium ${styles.titleColor}`}>
              JSON格式已自动转换
            </h4>
            <p className={`text-xs ${styles.textColor} mt-1`}>
              检测到非标准格式（{isMinimalFormat ? '简化格式' : '无效格式'}），
              已自动补充 {conversionInfo.convertedFields.length} 个缺失字段
              {conversionInfo.backupPath && '，原始文件已备份'}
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
          {/* 转换的字段列表 */}
          <div className="mb-3">
            <h5 className={`text-xs font-medium ${styles.titleColor} mb-2`}>
              已补充的字段：
            </h5>
            <div className="space-y-1">
              {conversionInfo.convertedFields.map((field, index) => (
                <div
                  key={index}
                  className={`text-xs ${styles.textColor} flex items-center gap-2`}
                >
                  <span className="w-4 h-4 flex items-center justify-center">
                    {field.isDefault ? '📝' : '🔄'}
                  </span>
                  <span className="font-medium">{getFieldDisplayName(field.fieldName)}</span>
                  <span className="text-gray-400">→</span>
                  <span className={`${
                    String(field.convertedValue).includes('{Need To Fill')
                      ? 'text-amber-600 italic'
                      : ''
                  }`}>
                    {typeof field.convertedValue === 'object'
                      ? JSON.stringify(field.convertedValue)
                      : String(field.convertedValue).substring(0, 50)}
                    {String(field.convertedValue).length > 50 && '...'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 警告信息 */}
          {conversionInfo.warnings.length > 0 && (
            <div className="mb-3">
              <h5 className={`text-xs font-medium ${styles.titleColor} mb-2`}>
                注意事项：
              </h5>
              <ul className={`text-xs ${styles.textColor} space-y-1 list-disc list-inside`}>
                {conversionInfo.warnings.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            </div>
          )}

          {/* 备份信息 */}
          {conversionInfo.backupPath && (
            <div className={`text-xs ${styles.textColor}`}>
              <span className="font-medium">备份位置：</span>
              <code className="ml-1 px-1 py-0.5 bg-white/50 rounded text-xs break-all">
                {conversionInfo.backupPath}
              </code>
            </div>
          )}

          {/* 转换置信度 */}
          <div className={`mt-2 text-xs ${styles.textColor} flex items-center gap-2`}>
            <span className="font-medium">格式检测置信度：</span>
            <div className="flex-1 max-w-32 h-1.5 bg-white/50 rounded-full overflow-hidden">
              <div
                className={`h-full ${
                  conversionInfo.confidence >= 0.8 ? 'bg-emerald-500' :
                  conversionInfo.confidence >= 0.5 ? 'bg-amber-500' : 'bg-red-500'
                }`}
                style={{ width: `${conversionInfo.confidence * 100}%` }}
              />
            </div>
            <span>{Math.round(conversionInfo.confidence * 100)}%</span>
          </div>

          {/* 查看详情按钮 */}
          {onShowDetails && (
            <button
              type="button"
              onClick={onShowDetails}
              className={`mt-3 w-full text-xs ${styles.textColor} border ${styles.border} rounded px-3 py-1.5 hover:bg-white/50 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1`}
            >
              查看完整转换日志
            </button>
          )}
        </div>
      )}

      {/* 需要手动填写的提示 */}
      {hasPlaceholders && !isExpanded && (
        <div className="mt-2 text-xs text-amber-600 flex items-center gap-1">
          <span>💡</span>
          <span>部分字段使用了占位符，建议手动完善标注内容</span>
        </div>
      )}
    </div>
  );
};

export default ConversionNotice;
