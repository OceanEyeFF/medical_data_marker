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

  const handleImageSelect = (index: number) => {
    onImageIndexChange(index);
  };

  return (
    <div className="image-navigator bg-gray-50 border-t border-gray-200 min-h-[180px] max-h-[240px] flex flex-col">
      {/* ✨ 阶段4: 布局优化 - 高度从256px调整为400px */}
      <div className="navigator-header p-3 border-b border-gray-200">
        <h3 className="text-lg font-semibold mb-2">图像导航</h3>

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

      <div className="navigator-content flex-1 overflow-y-auto p-3">
        {selectedSequence ? (
          <>
            {/* 序列信息 */}
            <div className="sequence-info mb-3">
              <h3 className="text-lg font-semibold mb-1">序列信息</h3>
              <div className="text-sm text-gray-600">
                <div>模态: {selectedSequence.modality}</div>
                <div>序列描述: {selectedSequence.seriesDescription}</div>
                <div>
                  图像数量: {selectedSequence.images.length}
                </div>
              </div>
            </div>

            {/* 图像导航滑块 */}
            <div className="image-slider-section mt-3">
              <h3 className="text-lg font-semibold mb-2">图像导航</h3>

              {/* 滑块主体 */}
              <div className="slider-container relative">
                <input
                  type="range"
                  min="0"
                  max={selectedSequence.images.length - 1}
                  value={currentImageIndex}
                  onChange={(e) => handleImageSelect(Number(e.target.value))}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer
                             [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5
                             [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-blue-500 [&::-webkit-slider-thumb]:cursor-pointer
                             [&::-webkit-slider-thumb]:hover:bg-blue-600 [&::-webkit-slider-thumb]:transition-all
                             [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full
                             [&::-moz-range-thumb]:bg-blue-500 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:border-0"
                  style={{
                    background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${(currentImageIndex / (selectedSequence.images.length - 1)) * 100}%, #e5e7eb ${(currentImageIndex / (selectedSequence.images.length - 1)) * 100}%, #e5e7eb 100%)`
                  }}
                />

                {/* 刻度标记 */}
                <div className="ticks-container relative mt-2">
                  {(() => {
                    const tickInterval = selectedSequence.images.length > 50 ? 10 : 5;
                    const ticks = [];
                    for (let i = 0; i < selectedSequence.images.length; i += tickInterval) {
                      ticks.push(i);
                    }
                    if (selectedSequence.images.length - 1 % tickInterval !== 0) {
                      ticks.push(selectedSequence.images.length - 1);
                    }

                    return ticks.map((tickIndex) => (
                      <div
                        key={tickIndex}
                        className={`absolute w-0.5 bg-gray-400 transition-colors ${
                          tickIndex <= currentImageIndex ? 'bg-blue-500' : 'bg-gray-400'
                        }`}
                        style={{
                          left: `${(tickIndex / (selectedSequence.images.length - 1)) * 100}%`,
                          height: tickIndex % (tickInterval * 2) === 0 ? '12px' : '8px',
                          marginLeft: '-1px'
                        }}
                      />
                    ));
                  })()}
                </div>

                {/* 位置信息 */}
                <div className="position-info flex justify-between text-sm text-gray-600 mt-2">
                  <span className="flex items-center gap-2">
                    <span className="font-medium text-blue-600">图像 {currentImageIndex + 1}</span>
                    <span className="text-gray-400">/</span>
                    <span>{selectedSequence.images.length}</span>
                  </span>
                  <span className="text-xs text-gray-500">
                    {selectedSequence.images[currentImageIndex]?.metadata.instanceNumber ? (
                      <>实例 #{selectedSequence.images[currentImageIndex].metadata.instanceNumber}</>
                    ) : (
                      '无实例号'
                    )}
                  </span>
                </div>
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
