/**
 * DICOM查看器组件
 * 使用Cornerstone3D渲染DICOM图像
 */

import React, { useEffect, useRef, useState } from 'react';
import { RenderingEngine, Enums, cache } from '@cornerstonejs/core';
import { ensureInitialization } from '../utils/cornerstoneInit';
import cornerstoneDICOMImageLoader from '@cornerstonejs/dicom-image-loader';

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
  currentIndex?: number;        // 当前帧索引
  onIndexChange?: (index: number) => void;  // 索引变化回调
  viewportType?: Enums.ViewportType;
  onError?: (error: Error) => void;
  // ✨ 阶段4: 布局优化 - 动态高度支持
  height?: string | number;     // 自定义高度，支持px或calc()
}

function DicomViewer({
  imageIds,
  imageId,
  fileName,
  currentIndex = 0,
  onIndexChange,
  viewportType = Enums.ViewportType.STACK,
  onError,
  // ✨ 阶段4: 布局优化 - 动态高度支持
  height
}: DicomViewerProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const renderingEngineRef = useRef<RenderingEngine | null>(null);
  const viewportRef = useRef<any>(null);  // 用于存储viewport实例
  const initializedRef = useRef(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // 稳定的错误处理函数
  const handleError = React.useCallback((error: Error) => {
    const errorMessage = error instanceof Error ? error.message : '未知错误';
    console.error('[DicomViewer] 渲染错误:', errorMessage, error);
    setRenderError(`DICOM图像渲染失败: ${errorMessage}`);
    if (onError) {
      onError(error);
    }
  }, [onError]);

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

  /**
   * 切换到指定索引的图像
   * 使用 setImageIdIndex 实现帧级切换，避免重建渲染引擎
   */
  const switchToImage = React.useCallback(async (imageIndex: number) => {
    // 直接使用viewportRef.current（已经是StackViewport实例）
    const viewport = viewportRef.current;

    // 检查viewport是否已初始化
    if (!viewport) {
      return;
    }

    // 检查API是否可用
    if (typeof viewport.setImageIdIndex !== 'function') {
      return;
    }

    try {
      // 执行帧切换（内部有索引检查：相同索引直接返回）
      await viewport.setImageIdIndex(imageIndex);
    } catch (error) {
      // 使用稳定的错误处理
      handleError(error instanceof Error ? error : new Error('帧切换失败'));
    }
  }, [handleError, imageIds?.length]);

  useEffect(() => {
    const initializeViewer = async () => {
      // 🔍 调试：强制检查容器尺寸
      if (elementRef.current) {
        console.log('[DicomViewer] 🔍 [DEBUG] useEffect开始时容器尺寸:', elementRef.current.getBoundingClientRect());
        console.log('[DicomViewer] 🔍 [DEBUG] 父容器尺寸:', elementRef.current.parentElement?.getBoundingClientRect());
      }

      // 更严格的初始化检查
      if (initializedRef.current === true || displayImageIds.length === 0 || !elementRef.current) {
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
        console.log('[DicomViewer] 传入的height prop:', height);
        console.log('[DicomViewer] 父容器:', element.parentElement);
        console.log('[DicomViewer] 父容器尺寸:', element.parentElement?.getBoundingClientRect());

        if (rect.width < 100 || rect.height < 100) {
          const errorMsg = `视口尺寸过小 (${Math.round(rect.width)}x${Math.round(rect.height)}像素)，无法渲染图像。最小需要 100x100 像素。`;
          console.error('[DicomViewer]', errorMsg);
          console.error('[DicomViewer] 容器样式:', window.getComputedStyle(element));
          setRenderError(errorMsg);
          setLoading(false);
          return;
        }

        // 🚀 确保Cornerstone3D已初始化（简化后的调用）
        console.log('[DicomViewer] 确保Cornerstone3D已初始化...');
        await ensureInitialization();
        console.log('[DicomViewer] Cornerstone3D初始化完成');

        // 创建渲染引擎
        const renderingEngineId = 'medicalViewerEngine';

        // 记录渲染模式信息
        try {
          // 创建临时canvas来检查WebGL信息
          const tempCanvas = document.createElement('canvas');
          const gl = tempCanvas.getContext('webgl2') || tempCanvas.getContext('webgl');
          if (gl) {
            console.log('[DicomViewer] WebGL渲染模式信息:', {
              renderer: gl.getParameter(gl.RENDERER),
              vendor: gl.getParameter(gl.VENDOR),
              version: gl.getParameter(gl.VERSION)
            });
          }
        } catch (glError) {
          console.warn('[DicomViewer] 无法获取WebGL信息:', glError);
        }

        renderingEngineRef.current = new RenderingEngine(renderingEngineId);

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

        // 使用 RenderingEngine.setViewports 批量设置
        renderingEngineRef.current.setViewports([viewportInput]);

        await new Promise(resolve => setTimeout(resolve, 50));

        // 获取视窗实例
        const viewport = renderingEngineRef.current.getViewport(viewportId);
        assertIsDefined(viewport, 'Viewport must be defined');
        viewportRef.current = viewport;  // 保存引用

        // 类型断言：StackViewport 有 setStack 方法而 Viewport 没有
        const stackViewport = viewport as any;

        // 设置图像栈
        console.log('[DicomViewer] 设置图像栈:', displayImageIds.length);
        await stackViewport.setStack(displayImageIds);

        // 渲染
        console.log('[DicomViewer] 执行初始渲染...');
        await renderingEngineRef.current.render();

        console.log('[DicomViewer] 初始渲染完成');
        setLoading(false);

        // 🚀 阶段1修改：调用resize重新计算尺寸（响应式布局支持）
        console.log('[DicomViewer] 调用resize重新计算尺寸');
        console.log('[DicomViewer] resize前容器尺寸:', elementRef.current?.getBoundingClientRect());
        if (renderingEngineRef.current) {
          renderingEngineRef.current.resize(true, true);
          console.log('[DicomViewer] resize后容器尺寸:', elementRef.current?.getBoundingClientRect());
        }

        // 🔍 调试：延时再次检查容器尺寸（给DOM时间更新）
        setTimeout(() => {
          const rect = elementRef.current?.getBoundingClientRect();
          console.log('[DicomViewer] 延时100ms后容器尺寸:', rect);
          if (renderingEngineRef.current && rect && rect.height > 0) {
            console.log('[DicomViewer] 延时调用resize');
            renderingEngineRef.current.resize(true, true);
            console.log('[DicomViewer] 延时resize后尺寸:', elementRef.current?.getBoundingClientRect());
          }
        }, 100);

        // 预加载图像到缓存（提高交互响应性）
        for (let i = 0; i < displayImageIds.length; i++) {
          const imageId = displayImageIds[i];
          try {
            const cached = cache.getImage(imageId);
            if (!cached) {
              // 每10张图像打印一次进度，减少日志频率
              if (i % 10 === 0 || i === displayImageIds.length - 1) {
                console.log(`[DicomViewer] 预加载图像进度: ${i + 1}/${displayImageIds.length} (${Math.round((i + 1) / displayImageIds.length * 100)}%)`);
              }
              await cornerstoneDICOMImageLoader.wadouri.loadImage(imageId);
            }
          } catch (preloadError) {
            console.warn(`[DicomViewer] 预加载图像 ${imageId} 失败:`, preloadError);
          }
        }

        console.log('[DicomViewer] 缓存预加载完成');
      } catch (error) {
        handleError(error instanceof Error ? error : new Error('渲染失败'));
        setLoading(false);
      }
    };

    initializeViewer();

    // 清理函数
    return () => {
      console.log('[DicomViewer] 清理渲染引擎...');

      // 销毁渲染引擎
      if (renderingEngineRef.current) {
        try {
          console.log('[DicomViewer] 销毁渲染引擎:', renderingEngineRef.current?.id);
          renderingEngineRef.current.destroy();
          console.log('[DicomViewer] 渲染引擎已清理');
        } catch (error) {
          console.warn('[DicomViewer] 清理渲染引擎时出错:', error);
          console.warn('[DicomViewer] 错误详情:', {
            message: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : 'No stack trace'
          });
        }
        renderingEngineRef.current = null;
      }

      // 重置初始化标记
      initializedRef.current = false;
    };
  }, [displayImageIds, viewportType]);

  /**
   * 监听 currentIndex 变化，触发帧切换
   * 只有当 currentIndex 明确变化且 viewport 已初始化时才执行切换
   */
  useEffect(() => {
    // 条件检查：viewport已初始化、currentIndex是有效数字且渲染引擎已初始化
    if (viewportRef.current &&
        typeof currentIndex === 'number' &&
        initializedRef.current) {
      switchToImage(currentIndex);
    }
  }, [currentIndex, initializedRef.current, switchToImage]);

  /**
   * 监听键盘快捷键
   * 左箭头：上一张
   * 右箭头：下一张
   */
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // 如果用户在输入框中，不处理快捷键
      if (event.target instanceof HTMLInputElement ||
          event.target instanceof HTMLTextAreaElement) {
        return;
      }

      // 左箭头键
      if (event.key === 'ArrowLeft') {
        event.preventDefault(); // 防止页面滚动
        if (onIndexChange && currentIndex > 0) {
          console.log('[DicomViewer] 键盘快捷键：上一张');
          onIndexChange(currentIndex - 1);
        }
      }

      // 右箭头键
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (onIndexChange && imageIds && currentIndex < imageIds.length - 1) {
          console.log('[DicomViewer] 键盘快捷键：下一张');
          onIndexChange(currentIndex + 1);
        }
      }
    };

    // 添加事件监听器
    window.addEventListener('keydown', handleKeyDown);

    // 清理函数：移除事件监听器
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [currentIndex, imageIds, onIndexChange]); // 依赖数组

  /**
   * 🚀 阶段1修改：监听窗口大小变化，自动调整渲染引擎
   * 当窗口大小改变时，重新计算Canvas尺寸，确保渲染区域正确显示
   */
  useEffect(() => {
    const handleResize = () => {
      if (renderingEngineRef.current && initializedRef.current) {
        console.log('[DicomViewer] 窗口大小变化，重新计算尺寸');
        renderingEngineRef.current.resize(true, false);
      }
    };

    // 使用requestAnimationFrame和setTimeout确保在DOM更新后再调用
    const debouncedResize = () => {
      setTimeout(() => {
        handleResize();
      }, 100);
    };

    window.addEventListener('resize', debouncedResize);

    return () => {
      window.removeEventListener('resize', debouncedResize);
    };
  }, [initializedRef.current]);

  return (
    <div className="relative h-full">
      {/* 图像信息面板 */}
      {fileName && (
        <div className="absolute top-4 left-4
                        bg-black bg-opacity-60 text-white
                        px-4 py-3 rounded-lg text-sm
                        backdrop-blur-sm
                        shadow-lg
                        z-10
                        max-w-xs image-info-panel">
          <div className="flex items-center gap-2">
            <svg
              className="w-4 h-4 opacity-70"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <span className="font-medium truncate">{fileName}</span>
          </div>
          <div className="mt-1 text-xs opacity-70">
            {currentIndex + 1} / {imageIds?.length || 0}
          </div>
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
        className="dicom-viewer h-full"
        style={{
          width: '100%',
          height: height || '100%'  // 支持自定义高度，默认自适应父容器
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

      {/* 左侧悬浮导航按钮 */}
      {imageIds && imageIds.length > 1 && (
        <button
          className="absolute left-4 top-1/2 transform -translate-y-1/2
                     bg-black bg-opacity-50 text-white p-3 rounded-full
                     hover:bg-opacity-75 transition-all duration-200 ease-in-out
                     disabled:opacity-30 disabled:cursor-not-allowed
                     focus:outline-none focus:ring-2 focus:ring-blue-400
                     shadow-lg hover:shadow-xl
                     z-10 nav-button"
          onClick={() => {
            console.log('[DicomViewer] 点击上一张按钮');
            onIndexChange && onIndexChange(currentIndex - 1);
          }}
          disabled={currentIndex <= 0}
          title="上一张 (←)"
          aria-label="上一张图像"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M15 18L9 12L15 6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}

      {/* 右侧悬浮导航按钮 */}
      {imageIds && imageIds.length > 1 && (
        <button
          className="absolute right-4 top-1/2 transform -translate-y-1/2
                     bg-black bg-opacity-50 text-white p-3 rounded-full
                     hover:bg-opacity-75 transition-all duration-200 ease-in-out
                     disabled:opacity-30 disabled:cursor-not-allowed
                     focus:outline-none focus:ring-2 focus:ring-blue-400
                     shadow-lg hover:shadow-xl
                     z-10 nav-button"
          onClick={() => {
            console.log('[DicomViewer] 点击下一张按钮');
            onIndexChange && onIndexChange(currentIndex + 1);
          }}
          disabled={currentIndex >= imageIds.length - 1}
          title="下一张 (→)"
          aria-label="下一张图像"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M9 6L15 12L9 18"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}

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
