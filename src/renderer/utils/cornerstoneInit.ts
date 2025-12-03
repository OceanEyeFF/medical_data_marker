/**
 * Cornerstone3D 初始化工具
 * 适用于 Cornerstone3D v4.12.5
 */

import { init as csRenderInit, getWebWorkerManager, setUseCPURendering, setPreferSizeOverAccuracy, cache, metaData, volumeLoader, cornerstoneStreamingImageVolumeLoader, cornerstoneStreamingDynamicImageVolumeLoader, utilities as csUtils } from '@cornerstonejs/core';
import { init as csToolsInit } from '@cornerstonejs/tools';
import cornerstoneDICOMImageLoader from '@cornerstonejs/dicom-image-loader';
import dicomParser from 'dicom-parser';
import ptScalingMetaDataProvider from './ptScalingMetaDataProvider';

let initialized = false;

async function initializeCornerstone(): Promise<void> {
  if (initialized) {
    console.log('[Cornerstone3D] 已在初始化状态，直接返回');
    return;
  }

  try {
    console.log('[Cornerstone3D] 开始初始化...');

    // 1. 初始化元数据提供者 (参考官方样例)
    initProviders();
    console.log('[Cornerstone3D] 元数据提供者初始化完成');

    // 2. 初始化DICOM图像加载器 (重要：这是v4的正确方式!)
    // 官方样例显示使用简单初始化即可，所有WebWorker配置自动处理
    cornerstoneDICOMImageLoader.init({
      maxWebWorkers: Math.max(1, Math.floor((navigator.hardwareConcurrency || 2) / 2)),
      strict: false
    });
    console.log('[Cornerstone3D] DICOM图像加载器初始化完成');

    // 3. 初始化音量加载器 (参考官方样例)
    initVolumeLoader();
    console.log('[Cornerstone3D] 音量加载器初始化完成');

    // 4. 初始化核心渲染引擎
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

    // 5. 初始化工具组件
    await csToolsInit();
    console.log('[Cornerstone3D] 工具组件初始化完成');

    // 6. 标记初始化完成
    initialized = true;
    console.log('[Cornerstone3D] 初始化成功');

    // 7. 延迟暴露核心API到全局（确保完全初始化后）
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
        (window as any).checkImageInCache = checkImageInCache;
        (window as any).debugLoadImage = debugLoadImage;
        (window as any).listCachedImages = listCachedImages;

        console.log('[Cornerstone3D] ✅ cache已暴露到全局 (window.cache)');
        console.log('[Cornerstone3D] ✅ cornerstoneWADOImageLoader已暴露到全局');
        console.log('[Cornerstone3D] ✅ checkImageInCache已暴露到全局');
        console.log('[Cornerstone3D] ✅ debugLoadImage已暴露到全局');
        console.log('[Cornerstone3D] ✅ listCachedImages已暴露到全局');
        console.log('[Cornerstone3D] 🎉 完整调试API已就绪');
        console.log('[Cornerstone3D] 验证命令:');
        console.log('  - window.checkImageInCache("dicomfile:0")');
        console.log('  - await window.debugLoadImage("dicomfile:0")');
        console.log('  - window.listCachedImages()');
        console.log('  - await window.cornerstoneWADOImageLoader.wadouri.loadImage("dicomfile:0")');

        // 立即验证暴露是否成功
        setTimeout(() => {
          console.log('[Cornerstone3D] 延迟验证window对象:', {
            cache: !!(window as any).cache,
            cornerstoneWADOImageLoader: !!(window as any).cornerstoneWADOImageLoader,
            checkImageInCache: !!(window as any).checkImageInCache,
            debugLoadImage: !!(window as any).debugLoadImage,
            listCachedImages: !!(window as any).listCachedImages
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
 * 确保Cornerstone3D已初始化，如果未初始化则先初始化
 * @returns 初始化Promise
 */
export async function ensureInitialization(): Promise<void> {
  if (!initialized) {
    console.log('[Cornerstone3D] 🔄 未初始化，开始主动初始化...');
    const startTime = Date.now();
    try {
      await initializeCornerstone();
      const duration = Date.now() - startTime;
      console.log(`[Cornerstone3D] ✅ 初始化完成，耗时 ${duration}ms`);
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(`[Cornerstone3D] ❌ 初始化失败 (耗时 ${duration}ms):`, error);
      throw error;
    }
  } else {
    console.log('[Cornerstone3D] ✅ 已初始化，直接使用');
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

/**
 * 调试工具：检查图像是否在cache中
 * @param imageId 图像ID
 * @returns cache状态信息
 */
export function checkImageInCache(imageId: string): {
  inCache: boolean;
  image?: any;
  error?: string;
} {
  try {
    const image = cache.getImage(imageId);
    return {
      inCache: !!image,
      image: image || undefined
    };
  } catch (error) {
    return {
      inCache: false,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

/**
 * 调试工具：加载图像并验证
 * @param imageId 图像ID
 * @returns 加载的图像对象
 */
export async function debugLoadImage(imageId: string): Promise<any> {
  console.log(`[Cornerstone3D Debug] 开始预加载图像: ${imageId}`);

  // 首先检查是否已在cache中
  const cacheStatus = checkImageInCache(imageId);
  console.log(`[Cornerstone3D Debug] 缓存状态:`, cacheStatus);

  if (cacheStatus.inCache) {
    console.log(`[Cornerstone3D Debug] 图像已在cache中，直接返回`);
    return cacheStatus.image;
  }

  // 使用官方DICOMImageLoader方式预加载图像
  console.log(`[Cornerstone3D Debug] 调用cornerstoneDICOMImageLoader.wadouri.loadImage...`);
  const result = await cornerstoneDICOMImageLoader.wadouri.loadImage(imageId);

  console.log(`[Cornerstone3D Debug] 图像预加载完成:`, {
    imageId,
    promise: !!result?.promise,
    cancelFn: typeof result?.cancelFn
  });

  // 从cache中获取图像对象
  const cachedImage = cache.getImage(imageId);
  console.log(`[Cornerstone3D Debug] 从cache获取图像:`, {
    rows: cachedImage?.rows,
    columns: cachedImage?.columns,
    pixelData: cachedImage ? !!cachedImage.getPixelData?.() : false,
    minPixelValue: cachedImage?.minPixelValue,
    maxPixelValue: cachedImage?.maxPixelValue,
    dataType: cachedImage?.getPixelData?.()?.constructor?.name,
    windowCenter: cachedImage?.windowCenter,
    windowWidth: cachedImage?.windowWidth
  });

  return cachedImage;
}

/**
 * 调试工具：列出cache中的所有图像
 */
export function listCachedImages(): {
  imageIds: string[];
  count: number;
  details: Array<{
    id: string;
    inCache: boolean;
    error?: string;
  }>;
} {
  try {
    // 注意：Cornerstone3D Cache没有提供获取所有imageIds的公共API
    // 这里我们简单地返回空数组，因为这个功能主要用于调试
    const imageIds: string[] = [];
    const details: Array<{ id: string; inCache: boolean; error?: string }> = [];

    console.log(`[Cornerstone3D Debug] Cache中的图像:`, {
      count: imageIds.length,
      imageIds,
      details,
      note: '注意：Cornerstone3D Cache未提供获取所有imageIds的公共API'
    });

    return {
      imageIds,
      count: imageIds.length,
      details
    };
  } catch (error) {
    console.error(`[Cornerstone3D Debug] 获取cache列表失败:`, error);
    return {
      imageIds: [],
      count: 0,
      details: []
    };
  }
}

// 导出Cornerstone3D cache实例
export { cache };

/**
 * 初始化元数据提供者 (参考官方样例)
 * 添加 PET 缩放元数据提供者和校准像素间距元数据提供者
 */
function initProviders(): void {
  // 添加PET缩放元数据提供者 (优先级10000)
  metaData.addProvider(
    ptScalingMetaDataProvider.get.bind(ptScalingMetaDataProvider),
    10000
  );

  // 添加校准像素间距元数据提供者 (优先级11000)
  const { calibratedPixelSpacingMetadataProvider } = csUtils;
  metaData.addProvider(
    calibratedPixelSpacingMetadataProvider.get.bind(calibratedPixelSpacingMetadataProvider),
    11000
  );
}

/**
 * 初始化音量加载器 (参考官方样例)
 * 注册 Cornerstone 流式图像音量加载器
 */
function initVolumeLoader(): void {
  // 注册未知音量加载器
  // 使用类型断言解决TypeScript类型兼容性问题
  volumeLoader.registerUnknownVolumeLoader(
    cornerstoneStreamingImageVolumeLoader as any
  );

  // 注册具体的音量加载器
  // 使用类型断言解决TypeScript类型兼容性问题
  volumeLoader.registerVolumeLoader(
    'cornerstoneStreamingImageVolume',
    cornerstoneStreamingImageVolumeLoader as any
  );

  volumeLoader.registerVolumeLoader(
    'cornerstoneStreamingDynamicImageVolume',
    cornerstoneStreamingDynamicImageVolumeLoader as any
  );
}
