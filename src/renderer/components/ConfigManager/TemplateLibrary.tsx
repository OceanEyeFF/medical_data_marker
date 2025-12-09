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
      { id: 'ct-chest', name: '胸部CT', description: '肺部检查、结节检测' },
      { id: 'ct-abdomen', name: '腹部CT', description: '腹部器官检查' },
      { id: 'ct-brain', name: '脑部CT', description: '脑部创伤、出血检查' }
    ],
    MRI: [
      { id: 'mri-brain', name: '脑部MRI', description: '脑肿瘤、神经检查' },
      { id: 'mri-spine', name: '脊柱MRI', description: '椎间盘、脊髓检查' },
      { id: 'mri-knee', name: '膝关节MRI', description: '软骨、韧带检查' }
    ],
    Xray: [
      { id: 'xray-chest', name: '胸部X光', description: '肺部、心脏轮廓检查' },
      { id: 'xray-bone', name: '骨骼X光', description: '骨折、关节检查' }
    ],
    Ultrasound: [
      { id: 'us-heart', name: '超声心动', description: '心脏功能、心腔测量' },
      { id: 'us-abdomen', name: '腹部超声', description: '肝胆胰脾检查' }
    ]
  };

  return (
    <div className={`template-library ${className}`}>
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-gray-800 mb-3">医学检查模板</h3>

        {/* 分类选择器 */}
        <div className="flex flex-wrap gap-2 mb-4">
          {Object.keys(templates).map((category) => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                selectedCategory === category
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {/* 模板列表 */}
        <div className="space-y-2">
          {templates[selectedCategory as keyof typeof templates]?.map((template) => (
            <div
              key={template.id}
              onClick={() => onSelectTemplate?.(template)}
              className="p-4 border border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 cursor-pointer transition-colors"
            >
              <div className="font-medium text-gray-800">{template.name}</div>
              <div className="text-sm text-gray-600 mt-1">{template.description}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default TemplateLibrary;
