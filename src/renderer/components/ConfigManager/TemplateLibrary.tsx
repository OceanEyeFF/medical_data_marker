/**
 * AI训练数据标注模板库组件
 * 提供病灶检测、器官分割、疾病分类等AI训练场景的预设模板
 */

import React, { useState } from 'react';

export interface TemplateLibraryProps {
  onSelectTemplate?: (template: any) => void;
  className?: string;
}

const TemplateLibrary: React.FC<TemplateLibraryProps> = ({
  onSelectTemplate,
  className = ''
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('病灶检测');

  // AI训练场景模板数据
  const templates = {
    病灶检测: [
      {
        id: 'nodule-detection',
        name: '结节检测',
        description: '肺部结节、肿块自动检测标注',
        icon: '🎯',
        tags: ['结节', '直径', '边缘', '密度', '位置']
      },
      {
        id: 'mass-detection',
        name: '肿块检测',
        description: '肿瘤、肿块识别与分割',
        icon: '🔬',
        tags: ['肿块', '形态', '边界', '强化', '血供']
      },
      {
        id: 'inflammation-detection',
        name: '炎症检测',
        description: '炎症区域识别与标注',
        icon: '🔥',
        tags: ['炎症', '范围', '密度', '渗出', '浸润']
      }
    ],
    器官分割: [
      {
        id: 'liver-segmentation',
        name: '肝脏分割',
        description: '肝脏及其分段自动分割',
        icon: '🫀',
        tags: ['肝脏', '分段', '体积', '密度', '血管']
      },
      {
        id: 'heart-segmentation',
        name: '心脏分割',
        description: '心腔、心肌结构分割',
        icon: '❤️',
        tags: ['心腔', '心肌', '瓣膜', '功能', '运动']
      },
      {
        id: 'kidney-segmentation',
        name: '肾脏分割',
        description: '肾脏及肾单位分割',
        icon: '🫘',
        tags: ['肾脏', '皮质', '髓质', '肾盂', '血管']
      }
    ],
    疾病分类: [
      {
        id: 'benign-malignant',
        name: '良恶性分类',
        description: '病灶良恶性智能分类',
        icon: '🤖',
        tags: ['良性', '恶性', '鉴别', '特征', '概率']
      },
      {
        id: 'severity-grading',
        name: '严重程度分级',
        description: '疾病严重程度自动分级',
        icon: '📊',
        tags: ['轻度', '中度', '重度', '分级', '评分']
      },
      {
        id: 'normal-abnormal',
        name: '正常异常识别',
        description: '正常与异常组织分类',
        icon: '🔍',
        tags: ['正常', '异常', '对照', '基线', '阈值']
      }
    ],
    其他场景: [
      {
        id: 'multi-task-learning',
        name: '多任务学习',
        description: '同时进行检测+分割+分类',
        icon: '🎭',
        tags: ['检测', '分割', '分类', '联合', '综合']
      },
      {
        id: 'temporal-analysis',
        name: '时序分析',
        description: '多时间点对比分析',
        icon: '⏰',
        tags: ['对比', '变化', '趋势', '进展', '随访']
      }
    ]
  };

  // 分类对应的渐变色
  const categoryColors = {
    病灶检测: 'from-blue-500 to-cyan-500',
    器官分割: 'from-emerald-500 to-teal-500',
    疾病分类: 'from-purple-500 to-pink-500',
    其他场景: 'from-orange-500 to-red-500'
  };

  return (
    <div className={`template-library bg-gradient-to-br from-slate-50 to-gray-100 rounded-xl p-6 ${className}`}>
      <div className="mb-6">
        <h3 className="text-xl font-bold text-gray-800 mb-2 flex items-center gap-2">
          <span className="text-2xl">🤖</span>
          AI训练数据标注模板库
        </h3>
        <p className="text-sm text-gray-600">选择适合的AI训练场景模板，快速开始配置</p>

        {/* 分类选择器 */}
        <div className="flex flex-wrap gap-3 mt-4">
          {Object.keys(templates).map((category) => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`px-6 py-3 rounded-xl text-sm font-semibold transition-all duration-300 transform hover:scale-105 hover:-translate-y-1 shadow-md hover:shadow-lg ${
                selectedCategory === category
                  ? `bg-gradient-to-r ${categoryColors[category as keyof typeof categoryColors]} text-white shadow-lg shadow-blue-500/30`
                  : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
              }`}
            >
              <span className="mr-2">
                {category === '病灶检测' && '🎯'}
                {category === '器官分割' && '🫀'}
                {category === '疾病分类' && '🤖'}
                {category === '其他场景' && '🎭'}
              </span>
              {category}
            </button>
          ))}
        </div>
      </div>

      {/* 模板列表 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {templates[selectedCategory as keyof typeof templates]?.map((template) => (
          <div
            key={template.id}
            onClick={() => onSelectTemplate?.(template)}
            className="group bg-white rounded-xl p-5 border border-gray-200 shadow-md hover:shadow-xl transition-all duration-300 transform hover:scale-105 hover:-translate-y-2 cursor-pointer hover:border-blue-400 relative overflow-hidden"
          >
            {/* 悬停时的背景装饰 */}
            <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

            <div className="relative z-10">
              {/* 图标和标题 */}
              <div className="flex items-center gap-3 mb-3">
                <div className="text-3xl group-hover:scale-110 transition-transform duration-300">
                  {template.icon}
                </div>
                <h4 className="font-semibold text-gray-800 group-hover:text-blue-600 transition-colors duration-300">
                  {template.name}
                </h4>
              </div>

              {/* 描述 */}
              <p className="text-sm text-gray-600 leading-relaxed group-hover:text-gray-700 mb-3">
                {template.description}
              </p>

              {/* 标签展示 */}
              {template.tags && (
                <div className="mb-3">
                  <div className="flex flex-wrap gap-1.5">
                    {template.tags.slice(0, 4).map((tag, index) => (
                      <span
                        key={index}
                        className="px-2 py-1 bg-gradient-to-r from-blue-50 to-purple-50 text-blue-600 text-xs rounded-md border border-blue-200/50"
                      >
                        {tag}
                      </span>
                    ))}
                    {template.tags.length > 4 && (
                      <span className="px-2 py-1 text-gray-500 text-xs">
                        +{template.tags.length - 4}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* 选中指示器 */}
              <div className="mt-3 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-gradient-to-r from-blue-400 to-purple-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                <span className="text-xs text-gray-500 group-hover:text-blue-500 transition-colors duration-300">
                  点击选择
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TemplateLibrary;
