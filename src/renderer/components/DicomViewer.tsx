/**
 * DICOM查看器组件 - 重构版
 * 使用DicomRenderer封装Cornerstone3D渲染逻辑
 *
 * 主要变更：
 * - 移除所有Cornerstone3D渲染逻辑
 * - 使用DicomRenderer类处理渲染
 * - 保留所有UI渲染逻辑
 * - 通过事件系统同步状态
 */

import React, { useEffect, useRef, useState } from 'react';
import { Enums } from '@cornerstonejs/core';
import { DicomRenderer, RendererCallbacks } from '../dicom';

interface DicomViewerProps {
  imageIds?: string[];
  imageId?: string;
  fileName?: string;
  currentIndex?: number;        // 当前帧索引
  onIndexChange?: (index: number) => void;  // 索引变化回调
  viewportType?: Enums.ViewportType;
  onError?: (error: Error) => void;
  // 布局优化 - 动态高度支持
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
  // 布局优化 - 动态高度支持
  height
}: DicomViewerProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<DicomRenderer | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentImageIndex, setCurrentImageIndex] = useState(currentIndex);
  const [isInitializing, setIsInitializing] = useState(false);

  // 确定要使用的图像ID列表
  const displayImageIds = React.useMemo(() => {
    return imageId ? [imageId] : (imageIds && imageIds.length > 0 ? imageIds : []);
  }, [imageId, imageIds]);

  // 稳定的错误处理函数
  const handleError = React.useCallback((error: Error) => {
    const errorMessage = error instanceof Error ? error.message : '未知错误';
    console.error('[DicomViewer] 渲染错误:', errorMessage, error);
    setRenderError(`DICOM图像渲染失败: ${errorMessage}`);
    if (onError) {
      onError(error);
    }
  }, [onError]);

  // 初始化DicomRenderer
  useEffect(() => {
    // 防止重复初始化 - 多层检查
    if (!elementRef.current || rendererRef.current || isInitializing) {
      return;
    }

    setIsInitializing(true); // 标记为初始化中

    // 创建DicomRenderer实例
    const renderer = new DicomRenderer({
      viewportId: 'CT_VOLUME',
      viewportType,
      element: elementRef.current,
      onError: handleError,
      onImageIndexChange: (index: number) => {
        setCurrentImageIndex(index);
        if (onIndexChange) {
          onIndexChange(index);
        }
      },
      onRenderComplete: () => {
        setLoading(false);
      }
    });

    rendererRef.current = renderer;

    // 初始化渲染器
    const initRenderer = async () => {
      try {
        await renderer.initialize();
      } catch (error) {
        handleError(error instanceof Error ? error : new Error('初始化失败'));
      } finally {
        // 无论成功或失败，都要重置初始化标记
        setIsInitializing(false);
      }
    };

    initRenderer();

    // 清理函数
    return () => {
      setIsInitializing(false);

      if (rendererRef.current) {
        rendererRef.current.destroy();
        rendererRef.current = null;
      }
    };
  }, []); // 空依赖数组，只在组件挂载时执行一次

  // 监听图像ID列表变化，更新渲染器
  useEffect(() => {
    const updateImages = async () => {
      // 添加渲染器初始化状态检查
      if (!rendererRef.current) {
        console.log('[DicomViewer] ⚠️ 渲染器未初始化，跳过图像更新');
        return;
      }

      if (displayImageIds.length === 0) {
        console.log('[DicomViewer] ⚠️ imageIds为空，跳过图像更新');
        return;
      }

      console.log('[DicomViewer] 🔄 开始设置图像栈', {
        imageCount: displayImageIds.length,
        firstImageId: displayImageIds[0],
        currentImageIndex
      });

      try {
        await rendererRef.current!.setImageIds(displayImageIds, currentImageIndex);
        console.log('[DicomViewer] ✅ 图像栈设置成功');
        rendererRef.current!.render();
      } catch (error) {
        console.error('[DicomViewer] ❌ 设置图像栈失败:', error);
        handleError(error instanceof Error ? error : new Error('更新图像失败'));
      }
    };

    // 使用setTimeout延迟执行，避免竞态条件
    const timeoutId = setTimeout(updateImages, 0);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [displayImageIds, currentImageIndex]);

  // 监听currentIndex变化，切换图像
  useEffect(() => {
    if (!rendererRef.current) {
      return;
    }

    const switchImage = async () => {
      try {
        await rendererRef.current!.setImageIndex(currentIndex);
      } catch (error) {
        handleError(error instanceof Error ? error : new Error('切换图像失败'));
      }
    };

    // 只有当索引真正变化时才切换
    if (currentImageIndex !== currentIndex) {
      switchImage();
    }
  }, [currentIndex]);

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
          onIndexChange(currentIndex - 1);
        }
      }

      // 右箭头键
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (onIndexChange && imageIds && currentIndex < imageIds.length - 1) {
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
   * 监听窗口大小变化，自动调整渲染引擎
   * 当窗口大小改变时，重新计算Canvas尺寸，确保渲染区域正确显示
   */
  useEffect(() => {
    const handleResize = () => {
      if (rendererRef.current) {
        rendererRef.current.resize(true);
      }
    };

    // 使用防抖处理，避免频繁调用
    const debouncedResize = () => {
      setTimeout(() => {
        handleResize();
      }, 100);
    };

    window.addEventListener('resize', debouncedResize);

    return () => {
      window.removeEventListener('resize', debouncedResize);
    };
  }, []); // 空依赖数组，只在挂载时绑定一次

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
      {displayImageIds.length > 0 && !renderError && !loading && (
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
              {/* WebGL测试按钮 - 用于验证上下文清理 */}
              <button
                className="px-3 py-1 text-sm bg-orange-100 text-orange-700 rounded hover:bg-orange-200"
                onClick={() => {
                  console.log('[DicomViewer] 手动触发WebGL上下文检查');
                  // 手动检查WebGL上下文
                  const canvasElements = document.querySelectorAll('canvas');
                  console.log(`[DicomViewer] 当前Canvas元素数量: ${canvasElements.length}`);

                  // 如果有全局测试函数，调用它
                  if (typeof (window as any).checkWebGLContexts === 'function') {
                    (window as any).checkWebGLContexts();
                  }

                  // 手动触发垃圾回收提示（如果支持）
                  if ((window as any).gc) {
                    (window as any).gc();
                  }
                }}
                title="检查WebGL上下文状态"
              >
                WebGL检查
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
