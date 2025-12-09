/**
 * 医学检查类型模板库组件
 * 提供CT、MRI、X光、超声等医学检查类型的预设模板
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
  const [selectedCategory, setSelectedCategory] = useState<string>('CT');

  // 医学检查类型模板数据
  const templates = {
    CT: [
      { id: 'ct-chest', name: '胸部CT', description: '肺部检查、结节检测', icon: '🫁' },
      { id: 'ct-abdomen', name: '腹部CT', description: '腹部器官检查', icon: '🫁' },
      { id: 'ct-brain', name: '脑部CT', description: '脑部创伤、出血检查', icon: '🧠' }
    ],
    MRI: [
      { id: 'mri-brain', name: '脑部MRI', description: '脑肿瘤、神经检查', icon: '🧠' },
      { id: 'mri-spine', name: '脊柱MRI', description: '椎间盘、脊髓检查', icon: '🦴' },
      { id: 'mri-knee', name: '膝关节MRI', description: '软骨、韧带检查', icon: '🦴' }
    ],
    Xray: [
      { id: 'xray-chest', name: '胸部X光', description: '肺部、心脏轮廓检查', icon: '🩻' },
      { id: 'xray-bone', name: '骨骼X光', description: '骨折、关节检查', icon: '🦴' }
    ],
    Ultrasound: [
      { id: 'us-heart', name: '超声心动', description: '心脏功能、心腔测量', icon: '💓' },
      { id: 'us-abdomen', name: '腹部超声', description: '肝胆胰脾检查', icon: '💓' }
    ]
  };

  // 分类对应的渐变色
  const categoryColors = {
    CT: 'from-blue-500 to-cyan-500',
    MRI: 'from-purple-500 to-pink-500',
    Xray: 'from-emerald-500 to-teal-500',
    Ultrasound: 'from-orange-500 to-red-500'
  };

  return (
    <div className={`template-library bg-gradient-to-br from-slate-50 to-gray-100 rounded-xl p-6 ${className}`}>
      <div className="mb-6">
        <h3 className="text-xl font-bold text-gray-800 mb-2 flex items-center gap-2">
          <span className="text-2xl">🏥</span>
          医学检查模板库
        </h3>
        <p className="text-sm text-gray-600">选择适合的医学检查模板，快速开始配置</p>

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
                {category === 'CT' && '🫁'}
                {category === 'MRI' && '🧠'}
                {category === 'Xray' && '🩻'}
                {category === 'Ultrasound' && '💓'}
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
              <p className="text-sm text-gray-600 leading-relaxed group-hover:text-gray-700">
                {template.description}
              </p>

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
