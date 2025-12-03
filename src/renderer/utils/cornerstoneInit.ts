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
  if (initialized) {
    console.log('[Cornerstone3D] 已在初始化状态，直接返回');
    return;
  }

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

    // 4. 标记初始化完成
    initialized = true;
    console.log('[Cornerstone3D] 初始化成功');

    // 5. 延迟暴露核心API到全局（确保完全初始化后）
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        console.log('[Cornerstone3D] 开始暴露API到全局...');

        // 详细检查cache实例
        console.log('[Cornerstone3D] 当前cache类型:', typeof cache);
        console.log('[Cornerstone3D] 当前cache构造函数:', cache?.constructor?.name);
        console.log('[Cornerstone3D] cache.getImage方法:', typeof cache?.getImage);
        console.log('[Cornerstone3D] cache.getVolumes方法:', typeof cache?.getVolumes);

        (window as any).cache = cache;
        (window as any).cornerstoneWADOImageLoader = cornerstoneDICOMImageLoader;

        console.log('[Cornerstone3D] ✅ cache已暴露到全局 (window.cache)');
        console.log('[Cornerstone3D] ✅ cornerstoneWADOImageLoader已暴露到全局');
        console.log('[Cornerstone3D] 🎉 调试API已就绪');
        console.log('[Cornerstone3D] 验证命令: typeof window.cache?.getImage === "function"');

        // 立即验证暴露是否成功
        setTimeout(() => {
          console.log('[Cornerstone3D] 延迟验证window.cache:', {
            exists: !!(window as any).cache,
            type: typeof (window as any).cache,
            getImage: typeof (window as any).cache?.getImage,
            getVolumes: typeof (window as any).cache?.getVolumes
          });
        }, 50);
      }, 100);
    }
  } catch (error) {
    console.error('[Cornerstone3D] 初始化失败:', error);
    initialized = false;  // 重置状态
    throw error;
  }
}

/**
 * 等待Cornerstone3D初始化完成
 * @param timeout 超时时间（毫秒）
 * @returns 初始化成功的Promise
 */
export async function waitForInitialization(timeout: number = 10000): Promise<boolean> {
  const startTime = Date.now();

  console.log('[Cornerstone3D] 等待初始化完成...');

  while (!initialized) {
    if (Date.now() - startTime > timeout) {
      console.error('[Cornerstone3D] ❌ 初始化超时');
      throw new Error('Cornerstone3D初始化超时');
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  // 额外等待确保API暴露完成
  await new Promise(resolve => setTimeout(resolve, 200));

  console.log('[Cornerstone3D] ✅ 初始化完成');
  return true;
}

/**
 * 确保Cornerstone3D已初始化，如果未初始化则先初始化
 * @returns 初始化Promise
 */
export async function ensureInitialization(): Promise<void> {
  if (!initialized) {
    console.log('[Cornerstone3D] 未初始化，开始初始化...');
    await initializeCornerstone();
  } else {
    console.log('[Cornerstone3D] 已初始化，直接使用');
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
