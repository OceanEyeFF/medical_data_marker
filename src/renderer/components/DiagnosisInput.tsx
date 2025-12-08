/**
 * 诊断输入组件
 * 支持自然语言多行文本输入，用于输入诊断结论
 */

import React from 'react';

export interface DiagnosisInputProps {
  value: string;
  onChange: (value: string) => void;
  readonly?: boolean;
  placeholder?: string;
}

const DiagnosisInput: React.FC<DiagnosisInputProps> = ({
  value,
  onChange,
  readonly = false,
  placeholder = '请输入诊断结论...'
}) => {
  return (
    <div className="diagnosis-section mb-4">
      <label className="block text-sm font-medium text-gray-700 mb-2">
        诊断 (Diagnosis) <span className="text-red-500">*</span>
      </label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={readonly}
        placeholder={placeholder}
        rows={3}
        className="w-full px-3 py-2 border border-gray-300 rounded-md
                   focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                   disabled:bg-gray-100 disabled:cursor-not-allowed
                   resize-y min-h-[80px]"
      />
      <p className="text-xs text-gray-500 mt-1">
        请输入基于征象的诊断结论
      </p>
    </div>
  );
};

export default DiagnosisInput;
