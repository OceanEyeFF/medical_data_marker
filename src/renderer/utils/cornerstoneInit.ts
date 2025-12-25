/**
 * Cornerstone3D 初始化工具
 * 适用于 Cornerstone3D v4.12.5
 */

import
{
  init as csRenderInit,
  getWebWorkerManager,
  setPreferSizeOverAccuracy,
  cache,
  metaData,
  volumeLoader,
  cornerstoneStreamingImageVolumeLoader,
  cornerstoneStreamingDynamicImageVolumeLoader,
  utilities as csUtils
} from '@cornerstonejs/core';
import { init as csToolsInit } from '@cornerstonejs/tools';
import cornerstoneDICOMImageLoader from '@cornerstonejs/dicom-image-loader';
import dicomParser from 'dicom-parser';
import ptScalingMetaDataProvider from './ptScalingMetaDataProvider';
import * as cornerstone from '@cornerstonejs/core';

let initialized = false;

/**
 * peerImport函数 - 用于动态加载peer模块
 *
 * 重要说明：
 * - 主线程的 peerImport 只需要配置 UI 相关模块（如 dicom-microscopy-viewer）
 * - Worker 内部的 WASM 模块（@icr/polyseg-wasm, itk-wasm 等）已有独立实现
 * - VTK.js 是硬依赖，静态导入，无需通过 peerImport 加载
 *
 * 参考官方样例: example-repos/cornerstone3D/utils/demo/helpers/initDemo.ts
 * 参考源码: packages/core/src/init.ts:273-275
 */
async function peerImport(moduleId: string): Promise<any> {
  console.log(`[Cornerstone3D peerImport] 请求加载模块: ${moduleId}`);

  // 使用真正的运行时动态导入，避免 Vite 预构建时尝试解析未安装的模块
  // 通过 Function 构造函数创建动态导入，绕过静态分析
  const dynamicImport = async (modulePath: string): Promise<any> => {
    try {
      // 使用 new Function 避免 Vite 静态分析
      // eslint-disable-next-line no-new-func
      const importFn = new Function('modulePath', 'return import(modulePath)');
      return await importFn(modulePath);
    } catch (error) {
      console.warn(`[Cornerstone3D peerImport] 模块 "${modulePath}" 加载失败或未安装`);
      return null;
    }
  };

  // 支持的可选模块列表
  const supportedModules: string[] = [
    'dicom-microscopy-viewer', // WSI 全切片成像查看器
  ];

  if (supportedModules.includes(moduleId)) {
    const module = await dynamicImport(moduleId);
    if (module) {
      console.log(`[Cornerstone3D peerImport] ${moduleId} 加载成功`);
    }
    return module;
  }

  // 未知模块返回 null（符合官方默认行为）
  console.warn(`[Cornerstone3D peerImport] 未配置的模块: ${moduleId}`);
  return null;
}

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

    // 2. 初始化DICOM图像加载器 (官方无参数调用)
    // 参考官方样例: example-repos/cornerstone3D/utils/demo/helpers/initDemo.ts
    cornerstoneDICOMImageLoader.init();
    console.log('[Cornerstone3D] DICOM图像加载器初始化完成（官方标准配置）');

    // 3. 初始化音量加载器 (参考官方样例)
    initVolumeLoader();
    console.log('[Cornerstone3D] 音量加载器初始化完成');

    // 4. 初始化核心渲染引擎
    // WSL2 环境可能有 WebGL3 问题，尝试兼容配置
    console.log('[Cornerstone3D] 初始化渲染引擎...');

    try {
      await csRenderInit({
        peerImport,
        debug: {
          statsOverlay: true,
        },
        rendering: {
          preferSizeOverAccuracy: false
        }
      });
      console.log('[Cornerstone3D] 核心渲染引擎初始化完成');
    } catch (webglError) {
      console.warn('[Cornerstone3D] 渲染引擎初始化失败，尝试备用配置...', webglError);
      // 最终回退：使用最小配置
      await csRenderInit({
        peerImport,
        debug: {
          statsOverlay: true,
        },
        rendering: {
          preferSizeOverAccuracy: true
        }
      });
      console.log('[Cornerstone3D] 核心渲染引擎初始化完成 (备用模式)');
    }

    // 5. 初始化工具组件
    // 对于平面DICOM查看，polySeg不是必需的，使用默认配置即可
    // 参考官方样例: example-repos/cornerstone3D/utils/demo/helpers/initDemo.ts
    await csToolsInit();
    console.log('[Cornerstone3D] 工具组件初始化完成');

    // 6. 标记初始化完成
    initialized = true;
    console.log('[Cornerstone3D] 初始化成功');

    // 7. 暴露核心API到全局（同步暴露）
    if (typeof window !== 'undefined') {
      console.log('[Cornerstone3D] 暴露API到全局...');

      (window as any).cache = cache;
      (window as any).cornerstoneWADOImageLoader = cornerstoneDICOMImageLoader;
      (window as any).checkImageInCache = checkImageInCache;
      (window as any).debugLoadImage = debugLoadImage;
      (window as any).listCachedImages = listCachedImages;

      console.log('[Cornerstone3D] ✅ 完整调试API已就绪');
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
 * 参考官方样例: example-repos/cornerstone3D/utils/demo/helpers/initVolumeLoader.js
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
