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
      alert('请输入模板名称');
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
      alert('AI训练模板保存成功');
      // 重置表单
      setConfigName('');
      setConfigDescription('');
      setExtensionSchema({});
      setSelectedTemplate(null);
      setActiveTab('configs');
    } catch (error) {
      console.error('保存AI训练模板失败:', error);
      alert('保存AI训练模板失败，请重试');
    }
  };

  return (
    <div className={`config-manager bg-gradient-to-br from-slate-50 to-gray-100 rounded-2xl shadow-xl shadow-blue-500/10 border border-gray-200/50 overflow-hidden ${className}`}>
      {/* 装饰性背景元素 */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-blue-500/10 to-purple-500/5 rounded-full blur-2xl"></div>
      <div className="absolute bottom-0 left-0 w-24 h-24 bg-gradient-to-tr from-cyan-500/10 to-blue-500/5 rounded-full blur-xl"></div>

      <div className="relative z-10">
        {/* 标题栏 */}
        <div className="bg-white/80 backdrop-blur-sm border-b border-gray-200/50 px-8 py-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg">
              <span className="text-white text-xl">⚙️</span>
            </div>
            <div>
              <h2 className="text-2xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">
                AI训练数据标注配置中心
              </h2>
              <p className="text-sm text-gray-600 mt-1">管理AI训练数据标注模板和四字段配置</p>
            </div>
          </div>
        </div>

        {/* 标签导航 */}
        <div className="bg-white/60 backdrop-blur-sm border-b border-gray-200/50">
          <nav className="flex space-x-1 px-6">
            <button
              onClick={() => setActiveTab('templates')}
              className={`group relative py-4 px-6 font-semibold text-sm transition-all duration-300 rounded-t-lg ${
                activeTab === 'templates'
                  ? 'text-white bg-gradient-to-r from-blue-500 to-purple-600 shadow-lg shadow-blue-500/30'
                  : 'text-gray-600 hover:text-blue-600 hover:bg-blue-50/50'
              }`}
            >
              <span className="flex items-center gap-2">
                <span className="text-lg">
                  {activeTab === 'templates' ? '🎯' : '📖'}
                </span>
                AI训练模板库
              </span>
              {activeTab === 'templates' && (
                <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-purple-500/20 rounded-t-lg"></div>
              )}
            </button>
            <button
              onClick={() => setActiveTab('editor')}
              className={`group relative py-4 px-6 font-semibold text-sm transition-all duration-300 rounded-t-lg ${
                activeTab === 'editor'
                  ? 'text-white bg-gradient-to-r from-blue-500 to-purple-600 shadow-lg shadow-blue-500/30'
                  : 'text-gray-600 hover:text-blue-600 hover:bg-blue-50/50'
              }`}
            >
              <span className="flex items-center gap-2">
                <span className="text-lg">
                  {activeTab === 'editor' ? '✏️' : '📝'}
                </span>
                四字段编辑器
              </span>
              {activeTab === 'editor' && (
                <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-purple-500/20 rounded-t-lg"></div>
              )}
            </button>
            <button
              onClick={() => setActiveTab('configs')}
              className={`group relative py-4 px-6 font-semibold text-sm transition-all duration-300 rounded-t-lg ${
                activeTab === 'configs'
                  ? 'text-white bg-gradient-to-r from-blue-500 to-purple-600 shadow-lg shadow-blue-500/30'
                  : 'text-gray-600 hover:text-blue-600 hover:bg-blue-50/50'
              }`}
            >
              <span className="flex items-center gap-2">
                <span className="text-lg">
                  {activeTab === 'configs' ? '📋' : '📄'}
                </span>
                已保存配置
                <span className="ml-2 px-2 py-0.5 bg-gradient-to-r from-blue-400 to-purple-500 text-white text-xs rounded-full">
                  {configs.length}
                </span>
              </span>
              {activeTab === 'configs' && (
                <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-purple-500/20 rounded-t-lg"></div>
              )}
            </button>
          </nav>
        </div>

        {/* 内容区域 */}
        <div className="p-8 bg-white/40 backdrop-blur-sm">
          {activeTab === 'templates' && (
            <TemplateLibrary
              onSelectTemplate={handleTemplateSelect}
            />
          )}

          {activeTab === 'editor' && (
            <div className="space-y-8">
              {/* 基本信息 */}
              <div className="bg-white/80 backdrop-blur-sm rounded-xl p-6 shadow-lg border border-gray-200/50">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                  <span className="text-xl">📋</span>
                  模板基本信息
                </h3>
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-3">
                      模板名称
                    </label>
                    <input
                      type="text"
                      value={configName}
                      onChange={(e) => setConfigName(e.target.value)}
                      placeholder="例：肺部结节AI训练模板"
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white/70 backdrop-blur-sm transition-all duration-300 hover:bg-white/90"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-3">
                      应用场景
                    </label>
                    <input
                      type="text"
                      value={configDescription}
                      onChange={(e) => setConfigDescription(e.target.value)}
                      placeholder="例：病灶检测-结节分类训练"
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white/70 backdrop-blur-sm transition-all duration-300 hover:bg-white/90"
                    />
                  </div>
                </div>
              </div>

              {/* Schema编辑器 */}
              <div className="bg-white/80 backdrop-blur-sm rounded-xl p-6 shadow-lg border border-gray-200/50">
                <ExtensionSchemaEditor
                  initialSchema={extensionSchema}
                  onChange={handleSchemaChange}
                />
              </div>

              {/* 操作按钮 */}
              <div className="flex justify-end space-x-4 pt-6 border-t border-gray-200/50">
                <button
                  onClick={() => {
                    setConfigName('');
                    setConfigDescription('');
                    setExtensionSchema({});
                    setSelectedTemplate(null);
                  }}
                  className="px-6 py-3 text-sm font-semibold text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 hover:shadow-md transition-all duration-300 transform hover:scale-105"
                >
                  🔄 重置
                </button>
                <button
                  onClick={handleSaveConfig}
                  className="px-6 py-3 text-sm font-semibold text-white bg-gradient-to-r from-blue-500 to-purple-600 rounded-xl hover:shadow-lg hover:shadow-blue-500/30 transition-all duration-300 transform hover:scale-105"
                >
                  💾 保存AI训练模板
                </button>
              </div>
            </div>
          )}

          {activeTab === 'configs' && (
            <div className="space-y-4">
              {configs.length === 0 ? (
                <div className="text-center py-16 bg-white/60 backdrop-blur-sm rounded-xl border border-gray-200/50">
                  <div className="text-6xl mb-4">📭</div>
                  <p className="text-lg font-semibold text-gray-600">暂无AI训练模板</p>
                  <p className="text-sm text-gray-500 mt-2">请先从模板库选择场景或创建新模板</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {configs.map((config) => (
                    <div
                      key={config.id}
                      onClick={() => selectConfig(config.id)}
                      className={`group p-6 rounded-xl cursor-pointer transition-all duration-300 transform hover:scale-105 hover:-translate-y-2 ${
                        currentConfig?.id === config.id
                          ? 'bg-gradient-to-br from-blue-500/10 to-purple-500/10 border-2 border-blue-400 shadow-xl shadow-blue-500/20'
                          : 'bg-white/80 backdrop-blur-sm border border-gray-200/50 hover:border-blue-300 hover:shadow-lg'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="text-2xl">
                            {currentConfig?.id === config.id ? '✅' : '📄'}
                          </span>
                          <h4 className={`font-semibold transition-colors duration-300 ${
                            currentConfig?.id === config.id ? 'text-blue-700' : 'text-gray-800 group-hover:text-blue-600'
                          }`}>
                            {config.name}
                          </h4>
                        </div>
                        {currentConfig?.id === config.id && (
                          <span className="px-2 py-1 bg-gradient-to-r from-blue-400 to-purple-500 text-white text-xs rounded-full">
                            当前
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 mb-4 leading-relaxed">
                        {config.description}
                      </p>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <span>📅</span>
                          <span>{new Date(config.updatedAt).toLocaleDateString()}</span>
                        </div>
                        <div className="text-xs text-blue-500 group-hover:text-blue-600 transition-colors duration-300">
                          点击选择 →
                        </div>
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
