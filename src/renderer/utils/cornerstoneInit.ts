/**
 * Cornerstone3D初始化工具
 * 用于初始化Cornerstone3D渲染引擎
 */

import { volumeLoader, cornerstoneStreamingImageVolumeLoader } from '@cornerstonejs/core';
import { init as csRenderInit } from '@cornerstonejs/core';
import { init as csToolsInit } from '@cornerstonejs/tools';
import { init as dicomImageLoaderInit } from '@cornerstonejs/dicom-image-loader';

let initialized = false;

export async function initializeCornerstone(): Promise<void> {
  if (initialized) return;

  try {
    // 1. 注册体积加载器
    try {
      (volumeLoader as any).registerUnknownVolumeLoader(
        cornerstoneStreamingImageVolumeLoader
      );
    } catch (error) {
      console.warn('注册体积加载器失败:', error);
    }

    // 2. 初始化核心组件
    await csRenderInit();
    await csToolsInit();

    // 3. 初始化DICOM加载器
    dicomImageLoaderInit({
      maxWebWorkers: navigator.hardwareConcurrency || 1
    });

    initialized = true;
    console.log('Cornerstone3D初始化成功');
  } catch (error) {
    console.error('Cornerstone3D初始化失败:', error);
    throw error;
  }
}

export function isCornerstoneInitialized(): boolean {
  return initialized;
}

export function resetCornerstone(): void {
  initialized = false;
}
