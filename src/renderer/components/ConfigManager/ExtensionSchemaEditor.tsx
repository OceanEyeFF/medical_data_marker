/**
 * 四字段Schema编辑器组件
 * 基于Finding+Diagnosis+ExtraInfos+HighValueImages的AI训练数据标注字段配置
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
    title: 'AI训练数据标注字段配置',
    properties: schema
  };

  // 四字段快速插入模板
  const quickFields = {
    findings: {
      type: 'string',
      title: '征象描述',
      description: '客观描述影像学征象和观察结果',
      minLength: 10,
      maxLength: 2000
    },
    diagnosis: {
      type: 'string',
      title: '诊断结论',
      description: '基于征象的诊断推理和建议',
      minLength: 10,
      maxLength: 1000
    },
    extraInfo: {
      type: 'array',
      title: '额外信息标签',
      description: '结构化的补充信息标签',
      items: {
        type: 'string'
      },
      uniqueItems: true,
      maxItems: 20
    },
    highValueImages: {
      type: 'array',
      title: '高价值图像',
      description: '具有诊断价值的关键图像文件',
      items: {
        type: 'string'
      },
      uniqueItems: true,
      maxItems: 10
    }
  };

  // AI训练扩展字段模板
  const aiTrainingFields = {
    confidence: {
      type: 'number',
      title: '置信度',
      description: 'AI模型的预测置信度',
      minimum: 0,
      maximum: 100,
      default: 80
    },
    severity: {
      type: 'string',
      title: '严重程度',
      description: '病灶严重程度分级',
      enum: ['轻度', '中度', '重度'],
      default: '轻度'
    },
    followup: {
      type: 'string',
      title: '随访建议',
      description: '后续检查或治疗建议',
      enum: ['3个月', '6个月', '1年', '无需随访'],
      default: '6个月'
    },
    quality: {
      type: 'string',
      title: '标注质量',
      description: '标注质量评估',
      enum: ['优秀', '良好', '一般', '需改进'],
      default: '良好'
    }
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
              AI训练数据标注字段配置
            </h3>
            <p className="text-sm text-gray-600 mt-1">
              基于四字段结构配置AI训练数据标注字段，支持Finding+Diagnosis+ExtraInfos+HighValueImages模式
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
              四字段快速配置
            </h4>
            <div className="mb-4">
              <p className="text-xs text-gray-500 mb-3">
                选择核心标注字段模板，快速构建AI训练数据标注结构
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => {
                    const newSchema = {
                      ...schema,
                      findings: quickFields.findings
                    };
                    handleSchemaChange(newSchema);
                  }}
                  className="group px-4 py-2 bg-gradient-to-r from-blue-500 to-cyan-500 text-white text-sm font-medium rounded-xl hover:shadow-lg hover:shadow-blue-500/30 transition-all duration-300 transform hover:scale-105"
                >
                  <span className="mr-2">🔍</span>
                  征象描述 (Findings)
                </button>
                <button
                  onClick={() => {
                    const newSchema = {
                      ...schema,
                      diagnosis: quickFields.diagnosis
                    };
                    handleSchemaChange(newSchema);
                  }}
                  className="group px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-sm font-medium rounded-xl hover:shadow-lg hover:shadow-emerald-500/30 transition-all duration-300 transform hover:scale-105"
                >
                  <span className="mr-2">💡</span>
                  诊断结论 (Diagnosis)
                </button>
                <button
                  onClick={() => {
                    const newSchema = {
                      ...schema,
                      extraInfo: quickFields.extraInfo
                    };
                    handleSchemaChange(newSchema);
                  }}
                  className="group px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white text-sm font-medium rounded-xl hover:shadow-lg hover:shadow-purple-500/30 transition-all duration-300 transform hover:scale-105"
                >
                  <span className="mr-2">🏷️</span>
                  额外信息 (ExtraInfo)
                </button>
                <button
                  onClick={() => {
                    const newSchema = {
                      ...schema,
                      highValueImages: quickFields.highValueImages
                    };
                    handleSchemaChange(newSchema);
                  }}
                  className="group px-4 py-2 bg-gradient-to-r from-orange-500 to-red-500 text-white text-sm font-medium rounded-xl hover:shadow-lg hover:shadow-orange-500/30 transition-all duration-300 transform hover:scale-105"
                >
                  <span className="mr-2">🖼️</span>
                  高价值图像 (Images)
                </button>
              </div>
            </div>

            <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
              <span className="text-lg">🤖</span>
              AI训练扩展字段
            </h4>
            <div>
              <p className="text-xs text-gray-500 mb-3">
                添加AI训练特有的扩展字段，提升标注数据质量
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => {
                    const newSchema = {
                      ...schema,
                      confidence: aiTrainingFields.confidence
                    };
                    handleSchemaChange(newSchema);
                  }}
                  className="group px-4 py-2 bg-gradient-to-r from-indigo-500 to-blue-600 text-white text-sm font-medium rounded-xl hover:shadow-lg hover:shadow-indigo-500/30 transition-all duration-300 transform hover:scale-105"
                >
                  <span className="mr-2">📊</span>
                  置信度
                </button>
                <button
                  onClick={() => {
                    const newSchema = {
                      ...schema,
                      severity: aiTrainingFields.severity
                    };
                    handleSchemaChange(newSchema);
                  }}
                  className="group px-4 py-2 bg-gradient-to-r from-red-500 to-pink-500 text-white text-sm font-medium rounded-xl hover:shadow-lg hover:shadow-red-500/30 transition-all duration-300 transform hover:scale-105"
                >
                  <span className="mr-2">⚠️</span>
                  严重程度
                </button>
                <button
                  onClick={() => {
                    const newSchema = {
                      ...schema,
                      followup: aiTrainingFields.followup
                    };
                    handleSchemaChange(newSchema);
                  }}
                  className="group px-4 py-2 bg-gradient-to-r from-yellow-500 to-orange-500 text-white text-sm font-medium rounded-xl hover:shadow-lg hover:shadow-yellow-500/30 transition-all duration-300 transform hover:scale-105"
                >
                  <span className="mr-2">⏰</span>
                  随访建议
                </button>
                <button
                  onClick={() => {
                    const newSchema = {
                      ...schema,
                      quality: aiTrainingFields.quality
                    };
                    handleSchemaChange(newSchema);
                  }}
                  className="group px-4 py-2 bg-gradient-to-r from-green-500 to-teal-500 text-white text-sm font-medium rounded-xl hover:shadow-lg hover:shadow-green-500/30 transition-all duration-300 transform hover:scale-105"
                >
                  <span className="mr-2">✅</span>
                  标注质量
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ExtensionSchemaEditor;
