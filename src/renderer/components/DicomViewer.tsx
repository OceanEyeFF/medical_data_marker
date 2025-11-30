/**
 * DICOM查看器组件
 * 使用Cornerstone3D渲染DICOM图像
 */

import React, { useEffect, useRef, useState } from 'react';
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
  const [renderError, setRenderError] = useState<string | null>(null);

  useEffect(() => {
    const initializeViewer = async () => {
      if (initializedRef.current || !imageIds.length || !elementRef.current) {
        return;
      }

      initializedRef.current = true;
      setRenderError(null);

      try {
        console.log('[DicomViewer] 开始初始化渲染引擎...', { imageCount: imageIds.length });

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

        // 验证图像ID格式
        console.log('[DicomViewer] 验证图像ID格式...', { imageIds });
        for (const id of imageIds) {
          if (typeof id !== 'string' || (!id.startsWith('wadouri:') && !id.startsWith('wadors:'))) {
            console.warn('[DicomViewer] 图像ID格式可能不正确:', id);
          }
        }

        // 加载图像
        try {
          console.log('[DicomViewer] 开始加载图像栈...', { imageIds: imageIds.length, sampleId: imageIds[0] });
          // @ts-expect-error - Cornerstone3D API可能因版本差异而变化
          viewport.setStack(imageIds);
          console.log('[DicomViewer] 图像栈设置成功');
        } catch (error) {
          const errorMessage = `设置图像栈失败: ${error instanceof Error ? error.message : '未知错误'}`;
          console.error('[DicomViewer]', errorMessage, error);
          setRenderError(errorMessage);
          throw error;
        }

        try {
          console.log('[DicomViewer] 开始渲染图像...');
          viewport.render();
          console.log('[DicomViewer] 渲染成功');
        } catch (error) {
          const errorMessage = `渲染失败: ${error instanceof Error ? error.message : '未知错误'}`;
          console.error('[DicomViewer]', errorMessage, error);
          setRenderError(errorMessage);
          throw error;
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : '未知错误';
        console.error('[DicomViewer] Cornerstone3D渲染失败:', errorMessage, error);
        setRenderError(`DICOM图像渲染失败: ${errorMessage}\n\n可能的原因:\n• 文件不是有效的DICOM P10格式\n• 文件损坏或不完整\n• 文件路径无法访问\n• 缺少DICM标识符（前132字节）`);
        if (onError && error instanceof Error) {
          onError(error);
        }
      }
    };

    initializeViewer();

    // 清理函数
    return () => {
      console.log('[DicomViewer] 清理渲染引擎...');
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
      {imageIds.length === 0 && !renderError && (
        <div className="text-white text-center">
          <div className="text-lg mb-2">暂无图像</div>
          <div className="text-sm text-gray-400">请选择一个DICOM序列</div>
        </div>
      )}

      {renderError && (
        <div className="text-red-400 text-center p-6 max-w-2xl">
          <div className="text-2xl mb-4">⚠️ 渲染错误</div>
          <pre className="text-sm text-left bg-gray-800 p-4 rounded overflow-auto whitespace-pre-wrap">
            {renderError}
          </pre>
          <div className="text-sm text-gray-400 mt-4">
            提示：请确保使用的是标准的DICOM P10格式文件，且文件完整无损。
          </div>
        </div>
      )}
    </div>
  );
}

export default DicomViewer;
