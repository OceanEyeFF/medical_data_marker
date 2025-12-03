/**
 * Cornerstone3D 初始化工具
 * 适用于 Cornerstone3D v4.12.5
 */

import { init as csRenderInit, getWebWorkerManager, setUseCPURendering, setPreferSizeOverAccuracy, cache } from '@cornerstonejs/core';
import { init as csToolsInit } from '@cornerstonejs/tools';
import cornerstoneDICOMImageLoader from '@cornerstonejs/dicom-image-loader';
import dicomParser from 'dicom-parser';

let initialized = false;

export async function initializeCornerstone(): Promise<void> {
  if (initialized) return;

  try {
    console.log('[Cornerstone3D] 开始初始化...');

    // 1. 初始化DICOM图像加载器 (重要：这是v4的正确方式!)
    // 不需要手动设置external属性，init()函数会自动处理
    cornerstoneDICOMImageLoader.init({
      maxWebWorkers: Math.max(1, Math.floor((navigator.hardwareConcurrency || 2) / 2)),
      strict: false
    });
    console.log('[Cornerstone3D] DICOM图像加载器初始化完成');

    // 2. 初始化核心渲染引擎
    // 注意：useCPURendering现在是配置项，不是enableCPURendering
    await csRenderInit({
      debug: {
        // 开发环境关闭stats overlay
        statsOverlay: false,
      },
      rendering: {
        // 使用CPU渲染作为fallback（对于不支持WebGL的环境）
        useCPURendering: true,  // VMware环境下强制使用CPU渲染，提高稳定性
        preferSizeOverAccuracy: false,
        // 使用新的contextPool渲染引擎
        renderingEngineMode: 'contextPool'
      }
    });
    console.log('[Cornerstone3D] 核心渲染引擎初始化完成');

    // 3. 初始化工具组件
    await csToolsInit();
    console.log('[Cornerstone3D] 工具组件初始化完成');

    // 4. 将cache暴露到全局（便于调试和测试）
    if (typeof window !== 'undefined') {
      (window as any).cache = cache;
      console.log('[Cornerstone3D] cache已暴露到全局 (window.cache)');
    }

    // 5. 标记初始化完成
    initialized = true;
    console.log('[Cornerstone3D] 初始化成功');
  } catch (error) {
    console.error('[Cornerstone3D] 初始化失败:', error);
    throw error;
  }
}

/**
 * 切换CPU渲染模式
 * @param enabled 是否启用CPU渲染
 */
export function enableCPURendering(enabled: boolean): void {
  setUseCPURendering(enabled);
  console.log(`[Cornerstone3D] CPU渲染模式: ${enabled ? '已启用' : '已禁用'}`);
}

/**
 * 切换大小优先模式
 * @param enabled 是否启用大小优先
 */
export function enablePreferSizeOverAccuracy(enabled: boolean): void {
  setPreferSizeOverAccuracy(enabled);
  console.log(`[Cornerstone3D] 大小优先模式: ${enabled ? '已启用' : '已禁用'}`);
}

export function isCornerstoneInitialized(): boolean {
  return initialized;
}

export function resetCornerstone(): void {
  initialized = false;
}

// 导出Cornerstone3D cache实例
export { cache };
