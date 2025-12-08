/**
 * 扩展内容组件
 * 使用 JSON Editor 处理扩展字段，支持动态表单
 */

import React, { useRef } from 'react';
import JsonEditorWrapper from './JsonEditorWrapper';

export interface ContentExtensionProps {
  schema: any; // JSON Schema
  value: Record<string, any>;
  onChange: (data: Record<string, any>) => void;
  onValidationError: (errors: any[]) => void;
  readonly?: boolean;
  collapsed?: boolean;
}

const ContentExtension: React.FC<ContentExtensionProps> = ({
  schema,
  value,
  onChange,
  onValidationError,
  readonly = false,
  collapsed = true
}) => {
  const editorRef = useRef<any>(null);

  // 判断是否有扩展字段配置
  const hasExtendedFields = schema && schema.properties && Object.keys(schema.properties).length > 0;

  if (!hasExtendedFields) {
    return null; // 无扩展字段时不显示
  }

  return (
    <div className="content-extension-section mb-4">
      <details open={!collapsed}>
        <summary className="text-sm font-medium text-gray-700 cursor-pointer mb-2">
          扩展字段 (可选)
          <span className="ml-2 text-xs text-gray-500">
            点击展开/折叠
          </span>
        </summary>

        <div className="mt-2 p-3 border border-gray-200 rounded-md bg-gray-50">
          <JsonEditorWrapper
            ref={editorRef}
            schema={schema}
            value={value}
            options={{
              theme: 'tailwind',
              iconlib: 'fontawesome5',
              show_errors: 'interaction',
              disable_edit_json: true,
              disable_properties: false,
              disable_collapse: false,
              prompt_before_delete: true,
              use_default_values: true,
              required_by_default: false,
            }}
            onChange={onChange}
            onValidationError={onValidationError}
            disabled={readonly}
          />
        </div>
      </details>
    </div>
  );
};

export default ContentExtension;
