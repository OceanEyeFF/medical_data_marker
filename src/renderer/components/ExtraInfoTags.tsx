/**
 * 额外信息标签组件
 * 支持添加、删除和选择常用标签
 */

import React, { useState } from 'react';

export interface ExtraInfoTagsProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  readonly?: boolean;
  suggestions?: string[];  // 常用标签建议
}

const ExtraInfoTags: React.FC<ExtraInfoTagsProps> = ({
  tags,
  onChange,
  readonly = false,
  suggestions = ['紧急', '复查', '待讨论', '典型病例', '罕见病例']
}) => {
  const [inputValue, setInputValue] = useState('');

  const handleAddTag = () => {
    const trimmed = inputValue.trim();
    if (trimmed && !tags.includes(trimmed)) {
      onChange([...tags, trimmed]);
      setInputValue('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    onChange(tags.filter(tag => tag !== tagToRemove));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag();
    }
  };

  return (
    <div className="extra-info-section mb-4">
      <label className="block text-sm font-medium text-gray-700 mb-2">
        额外信息 (Extra Info)
      </label>

      {/* 已添加标签 */}
      <div className="flex flex-wrap gap-2 mb-2">
        {tags.map((tag, index) => (
          <span
            key={index}
            className="inline-flex items-center px-2 py-1 rounded-full text-sm
                       bg-blue-100 text-blue-800"
          >
            {tag}
            {!readonly && (
              <button
                onClick={() => handleRemoveTag(tag)}
                className="ml-1 text-blue-600 hover:text-blue-800"
              >
                ×
              </button>
            )}
          </span>
        ))}
      </div>

      {/* 输入新标签 */}
      {!readonly && (
        <div className="flex gap-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入标签后按回车添加"
            className="flex-1 px-3 py-1.5 border border-gray-300 rounded-md text-sm
                       focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            onClick={handleAddTag}
            className="px-3 py-1.5 bg-blue-600 text-white rounded-md text-sm
                       hover:bg-blue-700"
          >
            添加
          </button>
        </div>
      )}

      {/* 常用标签建议 */}
      {!readonly && suggestions.length > 0 && (
        <div className="mt-2">
          <span className="text-xs text-gray-500">常用标签: </span>
          {suggestions.map((suggestion, index) => (
            <button
              key={index}
              onClick={() => {
                if (!tags.includes(suggestion)) {
                  onChange([...tags, suggestion]);
                }
              }}
              disabled={tags.includes(suggestion)}
              className="text-xs text-blue-600 hover:text-blue-800 ml-1
                         disabled:text-gray-400 disabled:cursor-not-allowed"
            >
              +{suggestion}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ExtraInfoTags;
