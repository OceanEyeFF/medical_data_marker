/**
 * 配置管理主组件
 * 整合模板库和扩展字段编辑器，提供完整的配置管理功能
 */

import React, { useState, useEffect } from 'react';
import { useConfigStore } from '../../stores/configStore';
import TemplateLibrary from './TemplateLibrary';
import ExtensionSchemaEditor from './ExtensionSchemaEditor';
import type { AnnotationConfig } from '../../../types/textAnnotation';

export interface ConfigManagerProps {
  className?: string;
}

const ConfigManager: React.FC<ConfigManagerProps> = ({
  className = ''
}) => {
  const { configs, currentConfig, loadConfigs, createConfig, updateConfig, selectConfig } = useConfigStore();

  // 本地状态
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);
  const [configName, setConfigName] = useState('');
  const [configDescription, setConfigDescription] = useState('');
  const [extensionSchema, setExtensionSchema] = useState<Record<string, any>>({});
  const [activeTab, setActiveTab] = useState<'templates' | 'editor' | 'configs'>('templates');

  // 加载配置列表
  useEffect(() => {
    loadConfigs();
  }, [loadConfigs]);

  // 处理模板选择
  const handleTemplateSelect = (template: any) => {
    setSelectedTemplate(template);
    setConfigName(template.name);
    setConfigDescription(template.description);
    setExtensionSchema({
      // 根据模板类型设置默认扩展字段
      [template.id]: {
        type: 'object',
        title: template.name,
        properties: {
          findings: {
            type: 'string',
            title: '检查发现',
            description: '详细描述检查发现'
          },
          impression: {
            type: 'string',
            title: '印象',
            description: '诊断印象'
          },
          recommendation: {
            type: 'string',
            title: '建议',
            description: '治疗建议或进一步检查建议'
          }
        }
      }
    });
    setActiveTab('editor');
  };

  // 处理扩展Schema变化
  const handleSchemaChange = (schema: Record<string, any>) => {
    setExtensionSchema(schema);
  };

  // 保存配置
  const handleSaveConfig = async () => {
    if (!configName.trim()) {
      alert('请输入配置名称');
      return;
    }

    const newConfig: AnnotationConfig = {
      id: Date.now().toString(),
      name: configName,
      description: configDescription,
      schema: extensionSchema,
      version: '1.0.0',
      isDefault: false,
      enabled: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: 'current-user',
      tags: []
    };

    try {
      await createConfig(newConfig);
      alert('配置保存成功');
      // 重置表单
      setConfigName('');
      setConfigDescription('');
      setExtensionSchema({});
      setSelectedTemplate(null);
      setActiveTab('configs');
    } catch (error) {
      console.error('保存配置失败:', error);
      alert('保存配置失败，请重试');
    }
  };

  return (
    <div className={`config-manager ${className}`}>
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {/* 标题栏 */}
        <div className="border-b border-gray-200 px-6 py-4">
          <h2 className="text-xl font-bold text-gray-800">配置管理</h2>
          <p className="text-sm text-gray-600 mt-1">管理医学检查模板和扩展字段配置</p>
        </div>

        {/* 标签导航 */}
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6">
            <button
              onClick={() => setActiveTab('templates')}
              className={`py-4 px-2 border-b-2 font-medium text-sm ${
                activeTab === 'templates'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              模板库
            </button>
            <button
              onClick={() => setActiveTab('editor')}
              className={`py-4 px-2 border-b-2 font-medium text-sm ${
                activeTab === 'editor'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Schema编辑器
            </button>
            <button
              onClick={() => setActiveTab('configs')}
              className={`py-4 px-2 border-b-2 font-medium text-sm ${
                activeTab === 'configs'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              已有配置 ({configs.length})
            </button>
          </nav>
        </div>

        {/* 内容区域 */}
        <div className="p-6">
          {activeTab === 'templates' && (
            <TemplateLibrary
              onSelectTemplate={handleTemplateSelect}
            />
          )}

          {activeTab === 'editor' && (
            <div className="space-y-6">
              {/* 基本信息 */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    配置名称
                  </label>
                  <input
                    type="text"
                    value={configName}
                    onChange={(e) => setConfigName(e.target.value)}
                    placeholder="输入配置名称"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    描述
                  </label>
                  <input
                    type="text"
                    value={configDescription}
                    onChange={(e) => setConfigDescription(e.target.value)}
                    placeholder="输入配置描述"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Schema编辑器 */}
              <ExtensionSchemaEditor
                initialSchema={extensionSchema}
                onChange={handleSchemaChange}
              />

              {/* 操作按钮 */}
              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
                <button
                  onClick={() => {
                    setConfigName('');
                    setConfigDescription('');
                    setExtensionSchema({});
                    setSelectedTemplate(null);
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300"
                >
                  重置
                </button>
                <button
                  onClick={handleSaveConfig}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-500 rounded-lg hover:bg-blue-600"
                >
                  保存配置
                </button>
              </div>
            </div>
          )}

          {activeTab === 'configs' && (
            <div className="space-y-4">
              {configs.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p>暂无配置</p>
                  <p className="text-sm mt-2">请先从模板库选择模板或创建新配置</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {configs.map((config) => (
                    <div
                      key={config.id}
                      onClick={() => selectConfig(config.id)}
                      className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                        currentConfig?.id === config.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-300 hover:border-blue-300 hover:bg-gray-50'
                      }`}
                    >
                      <div className="font-medium text-gray-800">{config.name}</div>
                      <div className="text-sm text-gray-600 mt-1">{config.description}</div>
                      <div className="text-xs text-gray-500 mt-2">
                        {new Date(config.updatedAt).toLocaleDateString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConfigManager;
