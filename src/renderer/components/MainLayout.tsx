/**
 * 主布局组件
 * 整合所有功能面板的布局
 */

import React, { useState, useEffect } from 'react';
import FileBrowser from './FileBrowser';
import DicomViewer from './DicomViewer';
import ImageNavigator from './ImageNavigator';
import { useDicomStore, ModalityDirectory } from '../stores/dicomStore';
import { DicomWorkflow } from '../utils/dicomWorkflow';
import { Enums } from '@cornerstonejs/core';

function MainLayout() {
  const [workDir, setWorkDir] = useState<string | null>(null);
  const [cornerstoneError, setCornerstoneError] = useState<string | null>(null);

  const {
    sequences,
    selectedSequence,
    currentImageIndex,
    currentImage,
    setSequences,
    setSelectedSequence,
    setCurrentImageIndex,
    setError,
    loading
  } = useDicomStore();

  // 构建当前图像的imageIds
  const imageIds = React.useMemo(() => {
    if (!selectedSequence || !selectedSequence.images.length) {
      return [];
    }

    return selectedSequence.images.map(image => {
      // 将文件路径转换为WADO URL
      // 注意：这里需要根据实际的WADO服务器配置调整
      return `wadouri:${image.filePath}`;
    });
  }, [selectedSequence]);

  // 处理目录选择
  const handleSelectDirectory = async (modality: ModalityDirectory, dirId: string) => {
    if (!workDir) {
      setError('请先设置工作目录');
      return;
    }

    try {
      setError(null);
      await DicomWorkflow.loadDicomDirectory(workDir, modality.modalityType, dirId);
    } catch (error) {
      console.error('加载DICOM失败:', error);
    }
  };

  // 处理序列变化
  const handleSequenceChange = (sequence: any) => {
    setSelectedSequence(sequence);
  };

  // 处理图像索引变化
  const handleImageIndexChange = (index: number) => {
    setCurrentImageIndex(index);
  };

  return (
    <div className="main-layout flex flex-col h-screen bg-gray-100">
      {/* 顶部标题栏 */}
      <header className="header-bar bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-800">医疗数据标记工具</h1>
          <div className="flex items-center gap-4">
            <div className="version text-sm text-gray-500">v1.0.0</div>
          </div>
        </div>
      </header>

      {/* 主要内容区域 */}
      <div className="content-area flex-1 flex overflow-hidden">
        {/* 左侧文件浏览器 */}
        <FileBrowser
          workDir={workDir}
          onSelectDirectory={handleSelectDirectory}
        />

        {/* 中央查看器区域 */}
        <div className="center-panel flex-1 flex flex-col bg-gray-800">
          {/* 查看器标题栏 */}
          <div className="panel-header bg-gray-900 border-b border-gray-700 px-4 py-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">DICOM 查看器</h2>
              {selectedSequence && (
                <div className="text-sm text-gray-300">
                  {selectedSequence.seriesDescription}
                </div>
              )}
            </div>
          </div>

          {/* 查看器主体 */}
          <div className="panel-content flex-1 relative">
            {cornerstoneError ? (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-900 text-white">
                <div className="text-center">
                  <div className="text-lg mb-2">Cornerstone3D 初始化失败</div>
                  <div className="text-sm text-gray-400">{cornerstoneError}</div>
                </div>
              </div>
            ) : (
              <DicomViewer
                imageIds={imageIds}
                viewportType={Enums.ViewportType.STACK}
                onError={(error) => {
                  setCornerstoneError(error.message);
                }}
              />
            )}
          </div>

          {/* 底部图像导航器 */}
          {sequences.length > 0 && (
            <ImageNavigator
              sequences={sequences}
              selectedSequence={selectedSequence}
              onSequenceChange={handleSequenceChange}
              onImageIndexChange={handleImageIndexChange}
            />
          )}
        </div>

        {/* 右侧标注面板（暂留） */}
        <aside className="right-panel w-80 bg-gray-50 border-l border-gray-200 flex flex-col">
          <div className="panel-header bg-white border-b border-gray-200 px-4 py-3">
            <h2 className="text-lg font-semibold text-gray-800">标注面板</h2>
          </div>
          <div className="panel-content flex-1 p-4">
            <div className="placeholder text-gray-500 text-center mt-8">
              标注功能将在阶段3实现
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default MainLayout;
