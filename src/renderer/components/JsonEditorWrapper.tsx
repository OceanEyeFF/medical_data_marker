/**
 * JSON Editor React包装组件
 * 基于@json-editor/json-editor的TypeScript React封装
 */

import React, { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import { JSONEditor } from '@json-editor/json-editor';
import { type JSONEditorOptions } from '@json-editor/json-editor';
import type { FormValidationError } from '../../types/textAnnotation';
import ErrorBoundary from './ErrorBoundary';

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
    const isReadyRef = useRef<boolean>(false);

    // 默认配置
    const defaultOptions: JSONEditorOptions = {
      theme: 'tailwind',
      iconlib: 'fontawesome5',
      show_errors: 'interaction',
      disable_edit_json: true,
      disable_properties: false,
      disable_collapse: false, // 启用折叠功能，配合新样式
      prompt_before_delete: true,
      use_default_values: true,
      required_by_default: false,
      compact: false,
      display_required_only: false,
      // 新增样式优化选项
      object_layout: 'normal',
      table_layout: false,
      enum_names: [],
      // 自定义CSS类
      custom_validators: [],
      // 国际化
      language: 'zh',
      // 错误显示优化
      show_opt_in: false,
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
        const editor = editorRef.current;
        if (editor && isReadyRef.current) {
          try {
            editor.enable();
          } catch (error) {
            console.error('JSON Editor enable error:', error);
          }
        }
      },

      disable: () => {
        const editor = editorRef.current;
        if (editor && isReadyRef.current) {
          try {
            editor.disable();
          } catch (error) {
            console.error('JSON Editor disable error:', error);
          }
        }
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

        // 监听就绪事件 - 关键修复：只有ready事件触发后才设置为就绪状态
        editor.on('ready', () => {
          isReadyRef.current = true;
          if (onReady) {
            onReady(editor);
          }
        });

      } catch (error) {
        console.error('创建JSON Editor失败:', error);
        isReadyRef.current = false;
      }

      // 清理函数
      return () => {
        if (editorRef.current) {
          editorRef.current.destroy();
          editorRef.current = null;
          isReadyRef.current = false;
        }
      };
    }, [schema, value]);

    // 处理禁用状态
    useEffect(() => {
      const editor = editorRef.current;
      if (editor && isReadyRef.current) {
        try {
          if (disabled) {
            editor.disable();
          } else {
            editor.enable();
          }
        } catch (error) {
          console.error('JSON Editor enable/disable error:', error);
        }
      }
    }, [disabled]);

    return (
      <ErrorBoundary>
        <div
          ref={containerRef}
          className={`json-editor-container modern-json-editor ${className}`}
          style={style}
        />
      </ErrorBoundary>
    );
  }
);

JsonEditorWrapper.displayName = 'JsonEditorWrapper';

export default JsonEditorWrapper;
