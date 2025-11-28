/**
 * 图像导航器组件
 * 用于浏览DICOM序列和导航图像
 */

import React from 'react';
import { useDicomStore, DicomSequence } from '../stores/dicomStore';

interface ImageNavigatorProps {
  sequences: DicomSequence[];
  selectedSequence: DicomSequence | null;
  onSequenceChange: (sequence: DicomSequence) => void;
  onImageIndexChange: (index: number) => void;
}

function ImageNavigator({
  sequences,
  selectedSequence,
  onSequenceChange,
  onImageIndexChange
}: ImageNavigatorProps) {
  const { currentImageIndex } = useDicomStore();

  const handleSequenceSelect = (sequence: DicomSequence) => {
    onSequenceChange(sequence);
  };

  const handlePrevious = () => {
    if (currentImageIndex > 0) {
      onImageIndexChange(currentImageIndex - 1);
    }
  };

  const handleNext = () => {
    if (selectedSequence && currentImageIndex < selectedSequence.images.length - 1) {
      onImageIndexChange(currentImageIndex + 1);
    }
  };

  const handleImageSelect = (index: number) => {
    onImageIndexChange(index);
  };

  return (
    <div className="image-navigator bg-gray-50 border-t border-gray-200 h-64 flex flex-col">
      <div className="navigator-header p-4 border-b border-gray-200">
        <h3 className="text-lg font-semibold mb-3">图像导航</h3>

        {/* 序列选择 */}
        {sequences.length > 0 && (
          <div className="sequence-selector mb-3">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              选择序列
            </label>
            <select
              value={selectedSequence?.seriesUID || ''}
              onChange={(e) => {
                const sequence = sequences.find(s => s.seriesUID === e.target.value);
                if (sequence) {
                  handleSequenceSelect(sequence);
                }
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {sequences.map((sequence) => (
                <option key={sequence.seriesUID} value={sequence.seriesUID}>
                  {sequence.seriesDescription} ({sequence.modality}) - {sequence.images.length} 图像
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="navigator-content flex-1 overflow-y-auto p-4">
        {selectedSequence ? (
          <>
            {/* 图像信息 */}
            <div className="image-info mb-4">
              <div className="text-sm text-gray-600">
                <div>模态: {selectedSequence.modality}</div>
                <div>序列描述: {selectedSequence.seriesDescription}</div>
                <div>
                  图像数量: {selectedSequence.images.length}
                </div>
              </div>
            </div>

            {/* 导航控制 */}
            <div className="navigation-controls flex items-center gap-2 mb-4">
              <button
                onClick={handlePrevious}
                disabled={currentImageIndex <= 0}
                className={`px-4 py-2 rounded-lg font-medium ${
                  currentImageIndex <= 0
                    ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    : 'bg-blue-500 text-white hover:bg-blue-600'
                }`}
              >
                ◀ 上一张
              </button>

              <div className="flex-1 text-center">
                <span className="font-medium">
                  {currentImageIndex + 1} / {selectedSequence.images.length}
                </span>
              </div>

              <button
                onClick={handleNext}
                disabled={currentImageIndex >= selectedSequence.images.length - 1}
                className={`px-4 py-2 rounded-lg font-medium ${
                  currentImageIndex >= selectedSequence.images.length - 1
                    ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    : 'bg-blue-500 text-white hover:bg-blue-600'
                }`}
              >
                下一张 ▶
              </button>
            </div>

            {/* 图像缩略图列表 */}
            <div className="image-thumbnails">
              <div className="grid grid-cols-4 gap-2">
                {selectedSequence.images.map((image, index) => (
                  <div
                    key={index}
                    className={`thumbnail cursor-pointer rounded-lg border-2 overflow-hidden transition-all ${
                      currentImageIndex === index
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-blue-300'
                    }`}
                    onClick={() => handleImageSelect(index)}
                  >
                    <div className="aspect-square bg-gray-100 flex items-center justify-center">
                      <span className="text-xs text-gray-500">{index + 1}</span>
                    </div>
                    <div className="p-1 text-xs text-center text-gray-600">
                      {image.metadata.instanceNumber}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="text-center text-gray-500 mt-8">
            请选择一个序列
          </div>
        )}
      </div>
    </div>
  );
}

export default ImageNavigator;
