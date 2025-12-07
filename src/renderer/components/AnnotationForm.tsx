/**
 * 标注表单组件
 * 基于JSON Editor的动态表单生成
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import JsonEditorWrapper, { JsonEditorWrapperRef } from './JsonEditorWrapper';
import { useAnnotationStore } from '../stores/annotationStore';
import { useConfigStore } from '../stores/configStore';
import type { AnnotationConfig, FormValidationError } from '../../types/textAnnotation';

export interface AnnotationFormProps {
  /** 当前图像路径 */
  imagePath?: string | null;

  /** 是否只读模式 */
  readonly?: boolean;

  /** 表单高度 */
  height?: string | number;

  /** 保存回调 */
  onSave?: (data: Record<string, any>) => void;

  /** 取消回调 */
  onCancel?: () => void;

  /** 类名 */
  className?: string;
}

export default function AnnotationForm({
  imagePath,
  readonly = false,
  height = 400,
  onSave,
  onCancel,
  className = '',
}: AnnotationFormProps) {
  // 状态
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [validationErrors, setValidationErrors] = useState<FormValidationError[]>([]);
  const [isValid, setIsValid] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  // Store
  const { createAnnotation, updateAnnotation, selectedAnnotationId } = useAnnotationStore();
  const { selectedConfigId, configs, getConfig } = useConfigStore();

  // 编辑器引用
  const editorRef = useRef<JsonEditorWrapperRef>(null);

  // 当前配置
  const currentConfig = selectedConfigId ? getConfig(selectedConfigId) : undefined;

  // 当前选中的标注
  const selectedAnnotation = selectedAnnotationId
    ? useAnnotationStore.getState().getAnnotation(selectedAnnotationId)
    : null;

  // 加载初始数据
  useEffect(() => {
    if (selectedAnnotation && currentConfig) {
      // 编辑现有标注
      setFormData(selectedAnnotation.content);
      setIsDirty(false);
    } else if (currentConfig) {
      // 新建标注，使用默认配置
      setFormData(currentConfig.schema.default || {});
      setIsDirty(false);
    }
  }, [selectedAnnotation, currentConfig]);

  // 处理表单变化
  const handleFormChange = useCallback((data: Record<string, any>) => {
    setFormData(data);
    setIsDirty(true);
  }, []);

  // 处理验证错误
  const handleValidationError = useCallback((errors: FormValidationError[]) => {
    setValidationErrors(errors);
    setIsValid(errors.length === 0);
  }, []);

  // 表单验证
  const validateForm = useCallback((): boolean => {
    if (!editorRef.current) return false;

    const errors = editorRef.current.validate();
    setValidationErrors(errors);
    setIsValid(errors.length === 0);

    return errors.length === 0;
  }, []);

  // 保存标注
  const handleSave = useCallback(async () => {
    if (!imagePath || !currentConfig) {
      alert('请先选择图像和配置');
      return;
    }

    // 验证表单
    if (!validateForm()) {
      alert('请检查表单填写是否完整');
      return;
    }

    try {
      if (selectedAnnotation) {
        // 更新现有标注
        await updateAnnotation(selectedAnnotation.id, {
          content: formData,
        });
      } else {
        // 创建新标注
        await createAnnotation({
          imagePath,
          title: formData.title || '未命名标注',
          content: formData,
          configId: currentConfig.id,
          tags: formData.tags || [],
        });
      }

      // 调用保存回调
      if (onSave) {
        onSave(formData);
      }

      // 重置状态
      setIsDirty(false);
      alert('标注保存成功！');
    } catch (error) {
      console.error('保存标注失败:', error);
      alert(`保存失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }, [imagePath, currentConfig, selectedAnnotation, formData, updateAnnotation, createAnnotation, onSave, validateForm]);

  // 取消操作
  const handleCancel = useCallback(() => {
    if (isDirty) {
      if (!confirm('您有未保存的更改，确定要取消吗？')) {
        return;
      }
    }

    // 重置表单
    setFormData(currentConfig?.schema.default || {});
    setValidationErrors([]);
    setIsValid(false);
    setIsDirty(false);

    // 调用取消回调
    if (onCancel) {
      onCancel();
    }
  }, [isDirty, currentConfig, onCancel]);

  // 重置表单
  const handleReset = useCallback(() => {
    if (!confirm('确定要重置表单吗？所有未保存的更改将丢失。')) {
      return;
    }

    setFormData(currentConfig?.schema.default || {});
    setValidationErrors([]);
    setIsValid(false);
    setIsDirty(false);

    // 清空编辑器值
    if (editorRef.current) {
      editorRef.current.setValue(currentConfig?.schema.default || {});
    }
  }, [currentConfig]);

  // 如果没有配置，显示提示
  if (!currentConfig) {
    return (
      <div className={`annotation-form empty-state ${className}`}>
        <div className="flex flex-col items-center justify-center h-full text-gray-500">
          <svg
            className="w-16 h-16 mb-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          <p className="text-lg font-medium">请先选择一个标注配置</p>
          <p className="text-sm">从右侧配置列表中选择一个配置开始标注</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`annotation-form ${className}`}>
      {/* 表单头部 */}
      <div className="form-header border-b border-gray-200 pb-4 mb-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">
              {selectedAnnotation ? '编辑标注' : '新建标注'}
            </h3>
            <p className="text-sm text-gray-600 mt-1">
              配置: {currentConfig.name}
            </p>
          </div>

          {/* 操作按钮 */}
          <div className="flex items-center space-x-2">
            {!readonly && (
              <>
                <button
                  onClick={handleReset}
                  disabled={!isDirty}
                  className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  重置
                </button>
                <button
                  onClick={handleCancel}
                  className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  取消
                </button>
                <button
                  onClick={handleSave}
                  disabled={!isValid || !isDirty}
                  className="px-4 py-1.5 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  保存
                </button>
              </>
            )}
          </div>
        </div>

        {/* 状态指示 */}
        <div className="flex items-center space-x-4 mt-3 text-xs">
          {isDirty && (
            <span className="flex items-center text-amber-600">
              <span className="w-2 h-2 bg-amber-400 rounded-full mr-1"></span>
              有未保存的更改
            </span>
          )}
          {validationErrors.length > 0 && (
            <span className="flex items-center text-red-600">
              <span className="w-2 h-2 bg-red-400 rounded-full mr-1"></span>
              {validationErrors.length} 个验证错误
            </span>
          )}
          {isValid && isDirty && (
            <span className="flex items-center text-green-600">
              <span className="w-2 h-2 bg-green-400 rounded-full mr-1"></span>
              表单有效
            </span>
          )}
        </div>
      </div>

      {/* 验证错误显示 */}
      {validationErrors.length > 0 && (
        <div className="validation-errors bg-red-50 border border-red-200 rounded-md p-3 mb-4">
          <h4 className="text-sm font-medium text-red-800 mb-2">验证错误:</h4>
          <ul className="text-sm text-red-700 space-y-1">
            {validationErrors.map((error, index) => (
              <li key={index} className="flex items-start">
                <span className="w-2 h-2 bg-red-400 rounded-full mt-1.5 mr-2 flex-shrink-0"></span>
                <span>
                  <strong>{error.property}:</strong> {error.message}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* JSON编辑器表单 */}
      <div
        className="form-content"
        style={{ height: typeof height === 'number' ? `${height}px` : height }}
      >
        <JsonEditorWrapper
          ref={editorRef}
          schema={currentConfig.schema}
          value={formData}
          options={{
            theme: 'tailwind',
            iconlib: 'fontawesome5',
            show_errors: 'interaction',
            disable_edit_json: true,
            disable_properties: false,
            disable_collapse: true,
            prompt_before_delete: true,
            use_default_values: true,
            required_by_default: false,
          }}
          onChange={handleFormChange}
          onValidationError={handleValidationError}
          disabled={readonly}
          className="h-full"
        />
      </div>
    </div>
  );
}
