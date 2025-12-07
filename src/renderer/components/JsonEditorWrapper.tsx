/**
 * JSON Editor React包装组件
 * 基于@json-editor/json-editor的TypeScript React封装
 */

import React, { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import JSONEditor, { type JSONEditorOptions } from '@json-editor/json-editor';
import type { FormValidationError } from '../../types/textAnnotation';

export interface JsonEditorWrapperProps {
  /** JSON Schema定义 */
  schema: Record<string, any>;

  /** 初始值 */
  value?: Record<string, any>;

  /** 编辑器选项 */
  options?: JSONEditorOptions;

  /** 值变化回调 */
  onChange?: (value: Record<string, any>) => void;

  /** 验证错误回调 */
  onValidationError?: (errors: FormValidationError[]) => void;

  /** 编辑器就绪回调 */
  onReady?: (editor: JSONEditor) => void;

  /** 容器类名 */
  className?: string;

  /** 容器样式 */
  style?: React.CSSProperties;

  /** 禁用状态 */
  disabled?: boolean;
}

export interface JsonEditorWrapperRef {
  /** 获取当前值 */
  getValue: () => Record<string, any> | null;

  /** 设置值 */
  setValue: (value: Record<string, any>) => void;

  /** 验证表单 */
  validate: () => FormValidationError[];

  /** 启用编辑 */
  enable: () => void;

  /** 禁用编辑 */
  disable: () => void;

  /** 销毁编辑器 */
  destroy: () => void;

  /** 获取编辑器实例 */
  getEditor: () => JSONEditor | null;
}

/**
 * JSON Editor React包装组件
 */
const JsonEditorWrapper = forwardRef<JsonEditorWrapperRef, JsonEditorWrapperProps>(
  (
    {
      schema,
      value,
      options = {},
      onChange,
      onValidationError,
      onReady,
      className = '',
      style,
      disabled = false,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const editorRef = useRef<JSONEditor | null>(null);
    const previousValueRef = useRef<Record<string, any> | null>(null);

    // 默认配置
    const defaultOptions: JSONEditorOptions = {
      theme: 'tailwind',
      iconlib: 'fontawesome5',
      show_errors: 'interaction',
      disable_edit_json: true,
      disable_properties: false,
      disable_collapse: true,
      prompt_before_delete: true,
      use_default_values: true,
      required_by_default: false,
      compact: false,
      display_required_only: false,
      ...options,
    };

    // 暴露方法给父组件
    useImperativeHandle(ref, () => ({
      getValue: () => {
        return editorRef.current?.getValue() ?? null;
      },

      setValue: (newValue: Record<string, any>) => {
        if (editorRef.current) {
          editorRef.current.setValue(newValue);
        }
      },

      validate: () => {
        if (!editorRef.current) return [];
        const errors = editorRef.current.validate();
        return errors.map((error: any) => ({
          path: error.path || '',
          property: error.property || '',
          message: error.message || '',
          keyword: error.keyword,
          params: error.params,
        })) as FormValidationError[];
      },


      enable: () => {
        editorRef.current?.enable();
      },

      disable: () => {
        editorRef.current?.disable();
      },

      destroy: () => {
        if (editorRef.current) {
          editorRef.current.destroy();
          editorRef.current = null;
        }
      },

      getEditor: () => {
        return editorRef.current;
      },
    }));

    // 初始化和更新编辑器
    useEffect(() => {
      if (!containerRef.current) return;

      // 销毁现有编辑器
      if (editorRef.current) {
        editorRef.current.destroy();
        editorRef.current = null;
      }

      try {
        // 创建新编辑器
        const editor = new JSONEditor(containerRef.current, {
          schema,
          startval: value || {},
          ...defaultOptions,
        });

        editorRef.current = editor;

        // 监听变更事件
        editor.on('change', () => {
          if (onChange) {
            const currentValue = editor.getValue();
            // 只在值真正改变时触发回调
            const currentValueStr = JSON.stringify(currentValue);
            const previousValueStr = JSON.stringify(previousValueRef.current);
            if (currentValueStr !== previousValueStr) {
              previousValueRef.current = currentValue;
              onChange(currentValue);
            }
          }

          // 触发验证错误回调
          if (onValidationError) {
            const errors = editor.validate();
            const formattedErrors = errors.map((error: any) => ({
              path: error.path || '',
              property: error.property || '',
              message: error.message || '',
              keyword: error.keyword,
              params: error.params,
            })) as FormValidationError[];
            onValidationError(formattedErrors);
          }
        });

        // 监听就绪事件
        if (onReady) {
          editor.on('ready', () => {
            onReady(editor);
          });
        }

        // 如果有就绪监听器，立即触发
        setTimeout(() => {
          if (onReady && editor) {
            onReady(editor);
          }
        }, 0);

      } catch (error) {
        console.error('创建JSON Editor失败:', error);
      }

      // 清理函数
      return () => {
        if (editorRef.current) {
          editorRef.current.destroy();
          editorRef.current = null;
        }
      };
    }, [schema, value]);

    // 处理禁用状态
    useEffect(() => {
      if (editorRef.current) {
        if (disabled) {
          editorRef.current.disable();
        } else {
          editorRef.current.enable();
        }
      }
    }, [disabled]);

    return (
      <div
        ref={containerRef}
        className={`json-editor-container ${className}`}
        style={style}
      />
    );
  }
);

JsonEditorWrapper.displayName = 'JsonEditorWrapper';

export default JsonEditorWrapper;
