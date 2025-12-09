/**
 * 扩展字段Schema编辑器组件
 * 使用JSON Editor进行可视化的Schema编辑
 */

import React, { useState, useEffect } from 'react';
import JsonEditorWrapper from '../JsonEditorWrapper';

export interface ExtensionSchemaEditorProps {
  initialSchema?: Record<string, any>;
  onChange?: (schema: Record<string, any>) => void;
  readonly?: boolean;
  className?: string;
}

const ExtensionSchemaEditor: React.FC<ExtensionSchemaEditorProps> = ({
  initialSchema = {},
  onChange,
  readonly = false,
  className = ''
}) => {
  const [schema, setSchema] = useState<Record<string, any>>(initialSchema);

  // 处理Schema变化
  const handleSchemaChange = (newSchema: Record<string, any>) => {
    setSchema(newSchema);
    onChange?.(newSchema);
  };

  // 定义完整的Schema结构
  const fullSchema = {
    type: 'object',
    title: '扩展字段配置',
    properties: schema
  };

  return (
    <div className={`extension-schema-editor ${className}`}>
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg">
            <span className="text-white text-xl">🛠️</span>
          </div>
          <div>
            <h3 className="text-xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">
              扩展字段配置
            </h3>
            <p className="text-sm text-gray-600 mt-1">
              配置病例标注的扩展字段，使用JSON Schema格式定义字段类型、验证规则等
            </p>
          </div>
        </div>

        <div className="bg-white/80 backdrop-blur-sm border border-gray-200/50 rounded-xl overflow-hidden shadow-lg">
          <JsonEditorWrapper
            schema={fullSchema}
            value={schema}
            onChange={handleSchemaChange}
            disabled={readonly}
          />
        </div>

        {/* 快速插入按钮 */}
        {!readonly && (
          <div className="mt-6">
            <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
              <span className="text-lg">⚡</span>
              快速插入字段模板
            </h4>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => {
                  const newSchema = {
                    ...schema,
                    textField: {
                      type: 'string',
                      title: '文本字段',
                      description: '输入文本内容'
                    }
                  };
                  handleSchemaChange(newSchema);
                }}
                className="group px-4 py-2 bg-gradient-to-r from-blue-500 to-cyan-500 text-white text-sm font-medium rounded-xl hover:shadow-lg hover:shadow-blue-500/30 transition-all duration-300 transform hover:scale-105"
              >
                <span className="mr-2">📝</span>
                添加文本字段
              </button>
              <button
                onClick={() => {
                  const newSchema = {
                    ...schema,
                    numberField: {
                      type: 'number',
                      title: '数值字段',
                      description: '输入数值',
                      minimum: 0,
                      maximum: 100
                    }
                  };
                  handleSchemaChange(newSchema);
                }}
                className="group px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-sm font-medium rounded-xl hover:shadow-lg hover:shadow-emerald-500/30 transition-all duration-300 transform hover:scale-105"
              >
                <span className="mr-2">🔢</span>
                添加数值字段
              </button>
              <button
                onClick={() => {
                  const newSchema = {
                    ...schema,
                    selectField: {
                      type: 'string',
                      title: '选择字段',
                      description: '从选项中选择',
                      enum: ['选项1', '选项2', '选项3']
                    }
                  };
                  handleSchemaChange(newSchema);
                }}
                className="group px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white text-sm font-medium rounded-xl hover:shadow-lg hover:shadow-purple-500/30 transition-all duration-300 transform hover:scale-105"
              >
                <span className="mr-2">📋</span>
                添加选择字段
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ExtensionSchemaEditor;
