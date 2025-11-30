/**
 * DICOM查看器组件
 * 使用Cornerstone3D渲染DICOM图像
 */

import React, { useEffect, useRef } from 'react';
import { RenderingEngine, Enums } from '@cornerstonejs/core';
import { initializeCornerstone } from '../utils/cornerstoneInit';

// 类型断言工具函数，避免TypeScript警告
function assertIsDefined<T>(value: T, message?: string): asserts value is T {
  if (value === undefined || value === null) {
    throw new Error(message || 'Value must be defined');
  }
}

interface DicomViewerProps {
  imageIds: string[];
  viewportType?: Enums.ViewportType;
  onError?: (error: Error) => void;
}

function DicomViewer({
  imageIds,
  viewportType = Enums.ViewportType.STACK,
  onError
}: DicomViewerProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const renderingEngineRef = useRef<RenderingEngine | null>(null);
  const initializedRef = useRef(false);

  useEffect(() => {
    const initializeViewer = async () => {
      if (initializedRef.current || !imageIds.length || !elementRef.current) {
        return;
      }

      initializedRef.current = true;

      try {
        // 确保Cornerstone已初始化
        await initializeCornerstone();

        // 创建渲染引擎
        const renderingEngineId = 'medicalViewerEngine';
        const renderingEngine = new RenderingEngine(renderingEngineId);
        renderingEngineRef.current = renderingEngine;

        // 设置视窗
        const viewportId = 'CT_VOLUME';
        const viewportInput = {
          viewportId,
          type: viewportType,
          element: elementRef.current,
          defaultOptions: {
            orientation: Enums.OrientationAxis.SAGITTAL,
          },
        };
        renderingEngine.enableElement(viewportInput);

        // 获取视窗实例
        const viewport = renderingEngine.getViewport(viewportId);
        assertIsDefined(viewport, 'Viewport must be defined');

        // 加载图像
        try {
          // @ts-expect-error - Cornerstone3D API可能因版本差异而变化
          viewport.setStack(imageIds);
        } catch (error) {
          console.warn('无法设置堆栈，可能是API版本差异:', error);
        }

        try {
          viewport.render();
        } catch (error) {
          console.warn('渲染失败:', error);
        }
      } catch (error) {
        console.error('Cornerstone3D渲染失败:', error);
        if (onError && error instanceof Error) {
          onError(error);
        }
      }
    };

    initializeViewer();

    // 清理函数
    return () => {
      if (renderingEngineRef.current) {
        renderingEngineRef.current.destroy();
        renderingEngineRef.current = null;
      }
      initializedRef.current = false;
    };
  }, [imageIds, viewportType, onError]);

  return (
    <div
      ref={elementRef}
      className="dicom-viewer"
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: '#000',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {imageIds.length === 0 && (
        <div className="text-white text-center">
          <div className="text-lg mb-2">暂无图像</div>
          <div className="text-sm text-gray-400">请选择一个DICOM序列</div>
        </div>
      )}
    </div>
  );
}

export default DicomViewer;
