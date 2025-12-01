/**
 * Cornerstone3D初始化工具
 * 用于初始化Cornerstone3D渲染引擎
 */

import { init as csRenderInit, getRenderingEngines } from '@cornerstonejs/core';
import { init as csToolsInit } from '@cornerstonejs/tools';
import { init as dicomImageLoaderInit } from '@cornerstonejs/dicom-image-loader';

let initialized = false;

export async function initializeCornerstone(): Promise<void> {
  if (initialized) return;

  try {
    console.log('[Cornerstone3D] 开始初始化...');

    // 1. 初始化核心组件（启用CPU fallback）
    await csRenderInit({
      rendering: {
        // 启用CPU fallback以支持不支持WebGL的环境
        enableCPURendering: true,
      }
    });
    console.log('[Cornerstone3D] 核心组件初始化完成');

    // 2. 初始化工具组件
    await csToolsInit();
    console.log('[Cornerstone3D] 工具组件初始化完成');

    // 3. 初始化DICOM图像加载器
    dicomImageLoaderInit({
      maxWebWorkers: navigator.hardwareConcurrency || 1,
    });
    console.log('[Cornerstone3D] DICOM图像加载器初始化完成');

    // 4. 标记初始化完成
    initialized = true;
    console.log('[Cornerstone3D] 初始化成功');
  } catch (error) {
    console.error('[Cornerstone3D] 初始化失败:', error);
    throw error;
  }
}

export function isCornerstoneInitialized(): boolean {
  return initialized;
}

export function resetCornerstone(): void {
  initialized = false;
}
