/**
 * JSON兼容性设置组件
 * 允许用户配置JSON格式转换的行为
 */

import React, { useState, useCallback } from 'react';

/**
 * 兼容性设置接口
 */
export interface CompatibilityOptions {
  /** 启用自动转换 */
  enableAutoConvert: boolean;

  /** 自动备份原始文件 */
  autoBackupOriginal: boolean;

  /** 转换失败时的行为 */
  onConversionFailure: 'skip' | 'use_defaults' | 'request_manual' | 'abort';

  /** 显示转换通知 */
  showConversionNotice: boolean;

  /** 自动保存转换后的文件 */
  autoSaveConverted: boolean;
}

export interface CompatibilitySettingsProps {
  /** 当前设置 */
  options: CompatibilityOptions;

  /** 设置变更回调 */
  onChange: (options: CompatibilityOptions) => void;

  /** 是否禁用 */
  disabled?: boolean;

  /** 样式类名 */
  className?: string;
}

/**
 * 默认兼容性设置
 */
export const defaultCompatibilityOptions: CompatibilityOptions = {
  enableAutoConvert: true,
  autoBackupOriginal: true,
  onConversionFailure: 'use_defaults',
  showConversionNotice: true,
  autoSaveConverted: true
};

/**
 * 转换失败行为选项
 */
const failureActionOptions = [
  {
    value: 'skip',
    label: '跳过',
    description: '跳过无效文件，继续处理其他文件'
  },
  {
    value: 'use_defaults',
    label: '使用默认值',
    description: '使用占位符填充缺失字段'
  },
  {
    value: 'request_manual',
    label: '请求手动处理',
    description: '暂停并等待用户手动处理'
  },
  {
    value: 'abort',
    label: '终止操作',
    description: '遇到无效文件时终止整个操作'
  }
];

/**
 * JSON兼容性设置组件
 */
const CompatibilitySettings: React.FC<CompatibilitySettingsProps> = ({
  options,
  onChange,
  disabled = false,
  className = ''
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  // 更新单个选项
  const updateOption = useCallback(<K extends keyof CompatibilityOptions>(
    key: K,
    value: CompatibilityOptions[K]
  ) => {
    onChange({
      ...options,
      [key]: value
    });
  }, [options, onChange]);

  // 重置为默认设置
  const handleReset = useCallback(() => {
    onChange(defaultCompatibilityOptions);
  }, [onChange]);

  return (
    <div className={`compatibility-settings bg-white/80 backdrop-blur-sm rounded-xl border border-gray-200/50 shadow-sm ${className}`}>
      {/* 标题栏 */}
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50/50 transition-colors rounded-xl"
        disabled={disabled}
      >
        <div className="flex items-center gap-3">
          <span className="text-xl">🔧</span>
          <div className="text-left">
            <h3 className="text-sm font-semibold text-gray-800">JSON兼容性设置</h3>
            <p className="text-xs text-gray-500">
              配置非标准JSON文件的自动转换行为
            </p>
          </div>
        </div>
        <svg
          className={`w-5 h-5 text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* 展开的设置内容 */}
      {isExpanded && (
        <div className="px-4 pb-4 space-y-4">
          <div className="border-t border-gray-200/50 pt-4">
            {/* 自动转换开关 */}
            <div className="flex items-center justify-between py-2">
              <div className="flex-1">
                <label className="text-sm font-medium text-gray-700">
                  启用自动转换
                </label>
                <p className="text-xs text-gray-500">
                  自动检测并转换非标准JSON格式文件
                </p>
              </div>
              <button
                type="button"
                onClick={() => updateOption('enableAutoConvert', !options.enableAutoConvert)}
                disabled={disabled}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  options.enableAutoConvert
                    ? 'bg-blue-600'
                    : 'bg-gray-200'
                } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    options.enableAutoConvert ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* 自动备份开关 */}
            <div className="flex items-center justify-between py-2">
              <div className="flex-1">
                <label className="text-sm font-medium text-gray-700">
                  自动备份原始文件
                </label>
                <p className="text-xs text-gray-500">
                  转换前创建原始文件的备份副本
                </p>
              </div>
              <button
                type="button"
                onClick={() => updateOption('autoBackupOriginal', !options.autoBackupOriginal)}
                disabled={disabled || !options.enableAutoConvert}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  options.autoBackupOriginal
                    ? 'bg-blue-600'
                    : 'bg-gray-200'
                } ${disabled || !options.enableAutoConvert ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    options.autoBackupOriginal ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* 显示转换通知开关 */}
            <div className="flex items-center justify-between py-2">
              <div className="flex-1">
                <label className="text-sm font-medium text-gray-700">
                  显示转换通知
                </label>
                <p className="text-xs text-gray-500">
                  转换完成后显示详细信息提示
                </p>
              </div>
              <button
                type="button"
                onClick={() => updateOption('showConversionNotice', !options.showConversionNotice)}
                disabled={disabled || !options.enableAutoConvert}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  options.showConversionNotice
                    ? 'bg-blue-600'
                    : 'bg-gray-200'
                } ${disabled || !options.enableAutoConvert ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    options.showConversionNotice ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* 自动保存开关 */}
            <div className="flex items-center justify-between py-2">
              <div className="flex-1">
                <label className="text-sm font-medium text-gray-700">
                  自动保存转换结果
                </label>
                <p className="text-xs text-gray-500">
                  转换后自动覆盖原始文件
                </p>
              </div>
              <button
                type="button"
                onClick={() => updateOption('autoSaveConverted', !options.autoSaveConverted)}
                disabled={disabled || !options.enableAutoConvert}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  options.autoSaveConverted
                    ? 'bg-blue-600'
                    : 'bg-gray-200'
                } ${disabled || !options.enableAutoConvert ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    options.autoSaveConverted ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* 转换失败行为选择 */}
            <div className="py-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                转换失败时的处理方式
              </label>
              <select
                value={options.onConversionFailure}
                onChange={(e) => updateOption(
                  'onConversionFailure',
                  e.target.value as CompatibilityOptions['onConversionFailure']
                )}
                disabled={disabled || !options.enableAutoConvert}
                className={`w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                  disabled || !options.enableAutoConvert ? 'opacity-50 cursor-not-allowed bg-gray-100' : 'bg-white'
                }`}
              >
                {failureActionOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-gray-500">
                {failureActionOptions.find(o => o.value === options.onConversionFailure)?.description}
              </p>
            </div>

            {/* 操作按钮 */}
            <div className="flex justify-end pt-3 border-t border-gray-200/50 mt-4">
              <button
                type="button"
                onClick={handleReset}
                disabled={disabled}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                恢复默认设置
              </button>
            </div>
          </div>

          {/* 当前状态概览 */}
          <div className="bg-gray-50/80 rounded-lg p-3">
            <h4 className="text-xs font-medium text-gray-600 mb-2">当前配置概览</h4>
            <div className="flex flex-wrap gap-2">
              <span className={`inline-flex items-center px-2 py-1 rounded text-xs ${
                options.enableAutoConvert
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-gray-100 text-gray-500'
              }`}>
                {options.enableAutoConvert ? '✅ 自动转换' : '❌ 手动模式'}
              </span>
              {options.enableAutoConvert && (
                <>
                  <span className={`inline-flex items-center px-2 py-1 rounded text-xs ${
                    options.autoBackupOriginal
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-gray-100 text-gray-500'
                  }`}>
                    {options.autoBackupOriginal ? '💾 自动备份' : '📄 无备份'}
                  </span>
                  <span className={`inline-flex items-center px-2 py-1 rounded text-xs ${
                    options.showConversionNotice
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-gray-100 text-gray-500'
                  }`}>
                    {options.showConversionNotice ? '🔔 显示通知' : '🔕 静默模式'}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompatibilitySettings;
