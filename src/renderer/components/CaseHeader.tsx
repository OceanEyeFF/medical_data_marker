/**
 * 病例头部信息组件
 * 显示病例ID、图像数量和标注状态
 */

import React from 'react';

export interface CaseHeaderProps {
  casePath: string;
  imageCount: number;
  annotationStatus: 'new' | 'editing' | 'saved';
}

/**
 * 状态徽章组件
 */
const StatusBadge: React.FC<{ status: 'new' | 'editing' | 'saved' }> = ({ status }) => {
  const statusConfig = {
    new: { text: '🆕 新建', color: 'bg-gray-100 text-gray-700' },
    editing: { text: '✏️ 编辑中', color: 'bg-amber-100 text-amber-700' },
    saved: { text: '✅ 已保存', color: 'bg-green-100 text-green-700' }
  };

  const config = statusConfig[status];

  return (
    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${config.color}`}>
      {config.text}
    </span>
  );
};

const CaseHeader: React.FC<CaseHeaderProps> = ({
  casePath,
  imageCount,
  annotationStatus
}) => {
  // 从路径中提取病例ID（第三级文件夹名）
  const caseId = casePath.split('/').pop() || '未知病例';

  return (
    <div className="case-header border-b border-gray-200 pb-4 mb-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">
            病例: {caseId}
          </h3>
          <p className="text-sm text-gray-600 mt-1">
            包含 {imageCount} 张图像
          </p>
        </div>
        <StatusBadge status={annotationStatus} />
      </div>
    </div>
  );
};

export default CaseHeader;
