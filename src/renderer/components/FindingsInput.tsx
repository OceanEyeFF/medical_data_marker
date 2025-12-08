/**
 * 征象输入组件
 * 支持自然语言多行文本输入，用于描述影像征象
 */

import React from 'react';

export interface FindingsInputProps {
  value: string;
  onChange: (value: string) => void;
  readonly?: boolean;
  placeholder?: string;
}

const FindingsInput: React.FC<FindingsInputProps> = ({
  value,
  onChange,
  readonly = false,
  placeholder = '请描述观察到的影像征象...'
}) => {
  return (
    <div className="findings-section mb-4">
      <label className="block text-sm font-medium text-gray-700 mb-2">
        征象 (Findings) <span className="text-red-500">*</span>
      </label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={readonly}
        placeholder={placeholder}
        rows={4}
        className="w-full px-3 py-2 border border-gray-300 rounded-md
                   focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                   disabled:bg-gray-100 disabled:cursor-not-allowed
                   resize-y min-h-[100px]"
      />
      <p className="text-xs text-gray-500 mt-1">
        请使用自然语言描述影像中观察到的征象
      </p>
    </div>
  );
};

export default FindingsInput;
