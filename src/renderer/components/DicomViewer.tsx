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
  imageIds?: string[];
  imageId?: string;
  fileName?: string;
  viewportType?: Enums.ViewportType;
  onError?: (error: Error) => void;
}

function DicomViewer({
  imageIds,
  imageId,
  fileName,
  viewportType = Enums.ViewportType.STACK,
  onError
}: DicomViewerProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const renderingEngineRef = useRef<RenderingEngine | null>(null);
  const initializedRef = useRef(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  // 确定要使用的图像ID列表
  const displayImageIds = React.useMemo(() => {
    if (imageId) {
      return [imageId];
    }
    if (imageIds && imageIds.length > 0) {
      return imageIds;
    }
    return [];
  }, [imageId, imageIds]);

  useEffect(() => {
    const initializeViewer = async () => {
      if (initializedRef.current || displayImageIds.length === 0 || !elementRef.current) {
        return;
      }

      initializedRef.current = true;
      setRenderError(null);
      setLoading(true);

      try {
        console.log('[DicomViewer] 开始初始化渲染引擎...', {
          imageCount: displayImageIds.length,
          fileName: fileName || '未知文件',
          sampleId: displayImageIds[0]
        });

        // 验证容器尺寸
        const element = elementRef.current;
        const rect = element.getBoundingClientRect();
        console.log('[DicomViewer] 容器尺寸:', { width: rect.width, height: rect.height });

        if (rect.width < 100 || rect.height < 100) {
          const errorMsg = `视口尺寸过小 (${Math.round(rect.width)}x${Math.round(rect.height)}像素)，无法渲染图像。最小需要 100x100 像素。`;
          console.error('[DicomViewer]', errorMsg);
          setRenderError(errorMsg);
          setLoading(false);
          return;
        }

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
            // 不设置固定方向，让它自动适应
          },
        };
        renderingEngine.enableElement(viewportInput);

        // 等待一帧，确保element已正确挂载
        await new Promise(resolve => requestAnimationFrame(resolve));

        // 获取视窗实例
        const viewport = renderingEngine.getViewport(viewportId);
        assertIsDefined(viewport, 'Viewport must be defined');

        // 手动设置viewport尺寸
        try {
          const element = elementRef.current;
          if (element) {
            const rect = element.getBoundingClientRect();
            console.log('[DicomViewer] 手动设置viewport尺寸:', {
              width: rect.width,
              height: rect.height
            });
            // @ts-expect-error - Cornerstone3D API可能因版本差异而变化
            viewport.setSize(rect.width, rect.height);
          }
        } catch (error) {
          console.warn('[DicomViewer] 手动设置viewport尺寸失败:', error);
        }

        // 验证图像ID格式
        console.log('[DicomViewer] 验证图像ID格式...', { imageIds: displayImageIds });
        for (const id of displayImageIds) {
          if (typeof id !== 'string' ||
              (!id.startsWith('wadouri:') && !id.startsWith('wadors:') && !id.startsWith('dicomfile:'))) {
            console.warn('[DicomViewer] 图像ID格式可能不正确:', id);
          }
        }

        // 加载图像
        try {
          console.log('[DicomViewer] 开始加载图像栈...', {
            imageIds: displayImageIds.length,
            sampleId: displayImageIds[0]
          });
          // @ts-expect-error - Cornerstone3D API可能因版本差异而变化
          viewport.setStack(displayImageIds);
          console.log('[DicomViewer] 图像栈设置成功');
        } catch (error) {
          const errorMessage = `设置图像栈失败: ${error instanceof Error ? error.message : '未知错误'}`;
          console.error('[DicomViewer]', errorMessage, error);
          setRenderError(errorMessage);
          setLoading(false);
          throw error;
        }

        try {
          console.log('[DicomViewer] 开始渲染图像...');
          viewport.render();
          console.log('[DicomViewer] 渲染成功');
          setLoading(false);

          // 设置ResizeObserver监听容器尺寸变化
          if (elementRef.current && !resizeObserverRef.current) {
            resizeObserverRef.current = new ResizeObserver((entries) => {
              const viewport = renderingEngineRef.current?.getViewport(viewportId);
              if (viewport && entries.length > 0) {
                try {
                  const rect = entries[0].contentRect;
                  console.log('[DicomViewer] 容器尺寸变化:', {
                    width: rect.width,
                    height: rect.height
                  });
                  // 手动设置viewport尺寸以确保正确更新
                  // @ts-expect-error - Cornerstone3D API可能因版本差异而变化
                  viewport.setSize(rect.width, rect.height);
                  viewport.resize();
                  console.log('[DicomViewer] 视口已调整大小');
                } catch (error) {
                  console.warn('[DicomViewer] 调整视口大小时出错:', error);
                }
              }
            });
            resizeObserverRef.current.observe(elementRef.current);
            console.log('[DicomViewer] 已设置尺寸监听器');
          }
        } catch (error) {
          const errorMessage = `渲染失败: ${error instanceof Error ? error.message : '未知错误'}`;
          console.error('[DicomViewer]', errorMessage, error);
          setRenderError(errorMessage);
          setLoading(false);
          throw error;
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : '未知错误';
        console.error('[DicomViewer] Cornerstone3D渲染失败:', errorMessage, error);
        setRenderError(`DICOM图像渲染失败: ${errorMessage}\n\n可能的原因:\n• 文件不是有效的DICOM P10格式\n• 文件损坏或不完整\n• 文件路径无法访问\n• 缺少DICM标识符（前132字节）`);
        setLoading(false);
        if (onError && error instanceof Error) {
          onError(error);
        }
      }
    };

    initializeViewer();

    // 清理函数
    return () => {
      console.log('[DicomViewer] 清理渲染引擎...');

      // 清理ResizeObserver
      if (resizeObserverRef.current) {
        resizeObserverRef.current.disconnect();
        resizeObserverRef.current = null;
      }

      // 销毁渲染引擎
      if (renderingEngineRef.current) {
        try {
          // 获取所有viewport并销毁
          const viewportId = 'CT_VOLUME';
          const viewport = renderingEngineRef.current.getViewport(viewportId);
          if (viewport) {
            // @ts-expect-error - Cornerstone3D API可能因版本差异而变化
            viewport.destroy();
          }
          renderingEngineRef.current.destroy();
          console.log('[DicomViewer] 渲染引擎已清理');
        } catch (error) {
          console.warn('[DicomViewer] 清理渲染引擎时出错:', error);
        }
        renderingEngineRef.current = null;
      }
      initializedRef.current = false;
    };
  }, [displayImageIds, viewportType, onError, fileName]);

  return (
    <div className="relative">
      {/* 图像信息面板 */}
      {fileName && (
        <div className="absolute top-4 left-4 bg-black bg-opacity-50 text-white p-3 rounded-lg text-sm z-10">
          <div>文件: {fileName}</div>
        </div>
      )}

      {/* 加载指示器 */}
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900 bg-opacity-75 z-20">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-white">正在加载DICOM图像...</p>
          </div>
        </div>
      )}

      <div
        ref={elementRef}
        className="dicom-viewer"
        style={{
          width: '100%',
          height: '100%',
          minHeight: '500px', // 提高最小高度
          backgroundColor: '#000',
          position: 'relative',
          // 移除flex布局，避免与Cornerstone冲突
        }}
      >
        {displayImageIds.length === 0 && !renderError && !loading && (
          <div className="text-white text-center">
            <div className="text-lg mb-2">暂无图像</div>
            <div className="text-sm text-gray-400">
              {fileName ? '文件已选择，请等待渲染...' : '请选择一个DICOM序列'}
            </div>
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

      {/* 工具栏 */}
      {displayImageIds.length > 0 && !renderError && (
        <div className="absolute bottom-4 left-4 right-4 bg-white bg-opacity-90 p-2 rounded-lg shadow-lg z-10">
          <div className="flex items-center justify-between">
            <div className="flex space-x-2">
              <button className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200">
                缩放
              </button>
              <button className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200">
                平移
              </button>
              <button className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200">
                窗口调整
              </button>
            </div>
            <div className="text-sm text-gray-600">
              {fileName && `当前文件: ${fileName}`}
              {!fileName && displayImageIds.length > 0 && `图像数量: ${displayImageIds.length}`}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DicomViewer;
