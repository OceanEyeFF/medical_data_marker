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
    <div className="image-navigator bg-gray-50 border-t border-gray-200 h-[150px] flex flex-col">
      {/* ✨ 阶段4: 布局优化 - 高度压缩以释放DICOM查看器空间 */}
      <div className="navigator-header p-2 border-b border-gray-200">
        <h3 className="text-sm font-semibold">图像导航</h3>

        {/* 序列选择 */}
        {sequences.length > 0 && (
          <div className="sequence-selector mb-2">
            <select
              value={selectedSequence?.seriesUID || ''}
              onChange={(e) => {
                const sequence = sequences.find(s => s.seriesUID === e.target.value);
                if (sequence) {
                  handleSequenceSelect(sequence);
                }
              }}
              className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {sequences.map((sequence) => (
                <option key={sequence.seriesUID} value={sequence.seriesUID}>
                  {sequence.seriesDescription} ({sequence.modality})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="navigator-content flex-1 overflow-y-auto p-2">
        {selectedSequence ? (
          <>
            {/* 图像导航滑块 */}
            <div className="image-slider-section mt-1">
              <h3 className="text-sm font-semibold mb-1">图像 {currentImageIndex + 1}</h3>

              {/* 滑块主体 */}
              <div className="slider-container relative">
                <input
                  type="range"
                  min="0"
                  max={selectedSequence.images.length - 1}
                  value={currentImageIndex}
                  onChange={(e) => handleImageSelect(Number(e.target.value))}
                  className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer
                             [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4
                             [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-blue-500 [&::-webkit-slider-thumb]:cursor-pointer
                             [&::-webkit-slider-thumb]:hover:bg-blue-600 [&::-webkit-slider-thumb]:transition-all
                             [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full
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
                <div className="position-info flex justify-between text-xs text-gray-600 mt-1">
                  <span className="flex items-center gap-1">
                    <span className="font-medium text-blue-600">图像 {currentImageIndex + 1}</span>
                    <span className="text-gray-400">/</span>
                    <span>{selectedSequence.images.length}</span>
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
