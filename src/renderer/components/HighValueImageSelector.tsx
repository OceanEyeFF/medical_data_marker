/**
 * 高价值图像选择器组件
 * 支持多选图像，并提供快捷添加当前查看图像的功能
 */

import React from 'react';

export interface HighValueImageSelectorProps {
  /** 病例中所有图像文件名 */
  availableImages: string[];
  /** 已选中的高价值图像 */
  selectedImages: string[];
  /** 选择变化回调 */
  onChange: (selected: string[]) => void;
  /** 当前查看的图像 */
  currentViewingImage?: string;
  /** 是否只读 */
  readonly?: boolean;
}

const HighValueImageSelector: React.FC<HighValueImageSelectorProps> = ({
  availableImages,
  selectedImages,
  onChange,
  currentViewingImage,
  readonly = false
}) => {
  const handleToggleImage = (imageName: string) => {
    if (selectedImages.includes(imageName)) {
      onChange(selectedImages.filter(img => img !== imageName));
    } else {
      onChange([...selectedImages, imageName]);
    }
  };

  const handleAddCurrent = () => {
    if (currentViewingImage && !selectedImages.includes(currentViewingImage)) {
      onChange([...selectedImages, currentViewingImage]);
    }
  };

  return (
    <div className="high-value-images-section mb-4">
      <label className="block text-sm font-medium text-gray-700 mb-2">
        高价值图像 (High Value Images)
        <span className="ml-2 text-xs text-gray-500">
          已选 {selectedImages.length} / {availableImages.length}
        </span>
      </label>

      {/* 快捷添加当前图像 */}
      {!readonly && currentViewingImage && (
        <button
          onClick={handleAddCurrent}
          disabled={selectedImages.includes(currentViewingImage)}
          className="mb-2 px-3 py-1.5 text-sm bg-green-600 text-white rounded-md
                     hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
        >
          + 添加当前查看的图像
        </button>
      )}

      {/* 已选图像列表 */}
      {selectedImages.length > 0 && (
        <div className="selected-images mb-2 p-2 bg-green-50 rounded-md">
          <p className="text-xs text-green-700 mb-1 font-medium">已选择:</p>
          <div className="flex flex-wrap gap-1">
            {selectedImages.map((img, index) => (
              <span
                key={index}
                className="inline-flex items-center px-2 py-0.5 rounded text-xs
                           bg-green-200 text-green-800"
              >
                {img}
                {!readonly && (
                  <button
                    onClick={() => handleToggleImage(img)}
                    className="ml-1 text-green-600 hover:text-green-800"
                  >
                    ×
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 可选图像列表（折叠） */}
      {!readonly && (
        <details className="mt-2">
          <summary className="text-sm text-gray-600 cursor-pointer hover:text-gray-800">
            展开查看所有图像 ({availableImages.length} 张)
          </summary>
          <div className="mt-2 max-h-40 overflow-y-auto border border-gray-200 rounded-md p-2">
            {availableImages.map((img, index) => (
              <label
                key={index}
                className="flex items-center py-1 hover:bg-gray-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selectedImages.includes(img)}
                  onChange={() => handleToggleImage(img)}
                  className="mr-2"
                />
                <span className="text-sm text-gray-700">{img}</span>
                {img === currentViewingImage && (
                  <span className="ml-2 text-xs text-blue-600">(当前查看)</span>
                )}
              </label>
            ))}
          </div>
        </details>
      )}
    </div>
  );
};

export default HighValueImageSelector;
