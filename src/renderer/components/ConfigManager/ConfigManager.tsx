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

  // ======================================
  // [JSON Template隐藏开关]
  // ======================================
  // 隐藏原因: 简化界面，释放右侧面板空间，提升DICOM查看器布局美观度
  // 功能价值: 这些代码实现完整的AI训练数据标注模板管理功能，包括：
  //   - 11个预设场景模板(病灶检测、器官分割、疾病分类等)
  //   - 四字段Schema编辑器
  //   - 模板保存/加载/管理功能
  //   - 扩展字段动态配置
  // 恢复方法: 将 hideJsonTemplate 设为 false 即可恢复所有功能
  // ======================================
  const hideJsonTemplate = true;

  // 本地状态 - 仅在JSON Template功能启用时使用
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);
  const [configName, setConfigName] = useState('');
  const [configDescription, setConfigDescription] = useState('');
  const [extensionSchema, setExtensionSchema] = useState<Record<string, any>>({});
  // 默认标签页根据是否隐藏JSON Template功能动态选择
  const [activeTab, setActiveTab] = useState<'templates' | 'editor' | 'configs'>(
    hideJsonTemplate ? 'configs' : 'templates'
  );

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

        {/* 标签导航 - JSON Template相关标签页已条件隐藏 */}
        <div className="bg-white/60 backdrop-blur-sm border-b border-gray-200/50">
          <nav className="flex space-x-1 px-6">
            {/* ======================================
                 [已隐藏] AI训练模板库标签页
                 用途: 提供11个AI训练场景的预设模板快速配置
                 内容: TemplateLibrary组件，包含病灶检测、器官分割、疾病分类等模板
                 价值: 大幅简化模板创建流程，提升用户效率
                 隐藏原因: 当前阶段重点优化DICOM查看器空间，暂不需要此高级功能
                 ====================================== */}
            {!hideJsonTemplate && (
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
            )}

            {/* ======================================
                 [已隐藏] 四字段编辑器标签页
                 用途: 配置AI训练数据的标注字段结构
                 内容: ExtensionSchemaEditor组件，支持动态字段配置
                 价值: 允许用户自定义标注数据的结构，支持复杂标注需求
                 隐藏原因: 当前阶段使用固定字段配置，暂不需要动态配置
                 ====================================== */}
            {!hideJsonTemplate && (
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
            )}

            {/* ======================================
                 [已隐藏] 已保存配置标签页
                 用途: 管理已保存的AI训练模板配置
                 内容: 配置列表展示，支持选择、删除、编辑操作
                 价值: 支持模板复用，避免重复配置，提升工作效率
                 隐藏原因: 当前阶段模板数量少，暂不需要复杂的管理功能
                 ====================================== */}
            {!hideJsonTemplate && (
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
            )}
          </nav>
        </div>

        {/* 内容区域 - JSON Template相关内容已条件隐藏 */}
        <div className="p-8 bg-white/40 backdrop-blur-sm">
          {/* ======================================
               [已隐藏] AI训练模板库内容区域
               组件: TemplateLibrary
               功能: 展示11个预设模板，支持分类筛选（病灶检测/器官分割/疾病分类/其他场景）
               模板列表:
                 - 病灶检测: 结节检测、肿块检测、炎症检测
                 - 器官分割: 肝脏分割、心脏分割、肾脏分割
                 - 疾病分类: 良恶性分类、严重程度分级、正常异常识别
                 - 其他场景: 多任务学习、时序分析
               价值: 提供即用型模板，大幅减少配置时间
               隐藏原因: 当前阶段重点优化DICOM查看器空间，暂不需要复杂的模板选择功能
               恢复方法: 将 hideJsonTemplate 设为 false
               ====================================== */}
          {!hideJsonTemplate && activeTab === 'templates' && (
            <TemplateLibrary
              onSelectTemplate={handleTemplateSelect}
            />
          )}

          {/* ======================================
               [已隐藏] 四字段编辑器内容区域
               组件: ExtensionSchemaEditor
               功能: 动态配置AI训练数据的标注字段结构
               包含:
                 - 基本信息配置（模板名称、应用场景）
                 - Schema编辑器（动态字段配置）
                 - 保存/重置操作
               价值: 支持自定义标注数据结构，满足不同AI训练场景需求
               隐藏原因: 当前阶段使用固定字段配置，暂不需要动态Schema编辑
               恢复方法: 将 hideJsonTemplate 设为 false
               ====================================== */}
          {!hideJsonTemplate && activeTab === 'editor' && (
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

          {/* ======================================
               [已隐藏] 已保存配置内容区域
               功能: 管理已保存的AI训练模板配置列表
               包含:
                 - 空状态展示（暂无模板时的友好提示）
                 - 配置卡片列表（网格布局展示所有保存的模板）
                 - 当前选中状态标识
                 - 配置详情展示（名称、描述、更新时间）
               价值: 支持模板复用，避免重复配置，大幅提升工作效率
               隐藏原因: 当前阶段模板数量少，暂不需要复杂的管理功能
               未来恢复: 将 hideJsonTemplate 设为 false 即可恢复显示
               ====================================== */}
          {!hideJsonTemplate && activeTab === 'configs' && (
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

          {/* ======================================
               [JSON Template隐藏模式] 简化显示界面
               当 hideJsonTemplate 为 true 时显示
               目的: 保持ConfigManager组件的基本功能，同时隐藏复杂的JSON Template功能
               内容: 友好的提示信息，说明当前状态和未来恢复方法
               ====================================== */}
          {hideJsonTemplate && (
            <div className="text-center py-20 bg-white/60 backdrop-blur-sm rounded-xl border border-gray-200/50">
              <div className="text-7xl mb-6">🎯</div>
              <h3 className="text-2xl font-bold text-gray-700 mb-4">配置中心已简化</h3>
              <p className="text-gray-600 mb-6 max-w-md mx-auto leading-relaxed">
                JSON Template功能已隐藏以优化界面布局和DICOM查看器空间。<br/>
                未来如需使用AI训练模板功能，可轻松恢复。
              </p>
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-lg text-sm">
                <span>💡</span>
                <span>提示：只需将 hideJsonTemplate 设为 false 即可恢复功能</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConfigManager;
