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

// 🔑 关键修复：在模块加载时立即覆盖 dicomParser.parseDicom
// 必须在任何 Cornerstone 初始化之前执行，确保所有调用路径都使用容错版本
const originalParseDicom = dicomParser.parseDicom.bind(dicomParser);

(dicomParser as any).parseDicom = function(byteArray: Uint8Array, options: any = {}) {
  const enhancedOptions = {
    ...options,
    strict: false  // 强制使用非严格模式
  };

  console.log('[dicomParser] 📥 开始解析，使用 strict: false');

  try {
    const result = originalParseDicom(byteArray, enhancedOptions);
    console.log('[dicomParser] ✅ 解析成功');
    return result;
  } catch (error: any) {
    // 🔍 详细记录错误对象的完整结构
    console.error('[dicomParser] ⚠️ 解析遇到错误 - 完整错误对象:', error);
    console.error('[dicomParser] 错误详情:', {
      errorType: typeof error,
      errorKeys: error ? Object.keys(error) : [],
      exception: error?.exception,
      message: error?.message,
      dataSet: error?.dataSet,
      hasDataSet: !!error?.dataSet,
      offset: error?.exception?.match(/offset (\d+)/)?.[1]
    });

    // 如果有部分数据，就返回它！
    if (error?.dataSet) {
      console.warn('[dicomParser] 🔄 使用部分解析的数据继续（某些元数据可能缺失，但图像仍可渲染）');
      return error.dataSet;
    }

    // 🔑 新增: 即使没有 dataSet，也尝试从错误中提取任何可用信息
    console.error('[dicomParser] ❌ 无部分数据，但尝试检查错误对象的其他属性...');

    // 检查错误对象本身是否就是 dataSet（某些版本的 dicomParser 可能直接返回）
    if (error && typeof error === 'object' && 'byteArray' in error) {
      console.warn('[dicomParser] 🔄 错误对象本身可能是 dataSet，尝试返回');
      return error;
    }

    console.error('[dicomParser] ❌ 无法恢复，重新抛出错误');
    throw error;
  }
};

console.log('[dicomParser] ✅ 已在模块加载时覆盖 parseDicom 函数');

let initialized = false;
let initializing = false;
export let cornerstoneInitPromise: Promise<void> | null = null;

type CornerstoneInitStatus = 'start' | 'success' | 'error' | 'skip' | 'reuse';

function logCornerstoneInit(
  phase: string,
  status: CornerstoneInitStatus,
  duration?: number,
  extra?: Record<string, unknown>
): void {
  const payload = {
    timestamp: new Date().toISOString(),
    phase,
    status,
    duration,
    ...extra
  };
  console.log(`[CornerstoneInit] ${JSON.stringify(payload)}`);
}

function exposeCornerstoneInitPromise(promise: Promise<void> | null): void {
  if (typeof window === 'undefined') {
    return;
  }

  (window as any).__cornerstoneInitPromise = promise;
}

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
    /* c8 ignore next 3 */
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
  try {
    console.log('[Cornerstone3D] 开始初始化...');

    // 1. 初始化元数据提供者 (参考官方样例)
    initProviders();
    console.log('[Cornerstone3D] 元数据提供者初始化完成');

    // 2. 配置 DICOM 加载器的外部依赖 (必须在 init() 之前)
    // 注意: dicomParser.parseDicom 已在模块加载时被覆盖为容错版本
    // 参考官方文档: https://www.cornerstonejs.org/live-examples/dicomimageloader
    (cornerstoneDICOMImageLoader as any).external = {
      cornerstone: cornerstone,
      dicomParser: dicomParser  // ✅ 使用已修改的 dicomParser
    };
    console.log('[Cornerstone3D] ✅ DICOM加载器外部依赖配置完成');

    // 3. 初始化DICOM图像加载器 (添加容错配置)
    // 参考官方样例: example-repos/cornerstone3D/utils/demo/helpers/initDemo.ts
    // 重要: MR 图像通常包含私有序列,需要配置 dicomParser 容错模式
    cornerstoneDICOMImageLoader.init({
      // 🔑 关键配置1: strict: false 允许解析包含非标准序列的DICOM文件
      // 这对于 MR 图像特别重要,因为它们通常包含厂商私有序列
      // 当解析器遇到无法识别的序列时,会跳过而不是抛过异常
      // 参考: @cornerstonejs/dicom-image-loader/dist/esm/types/LoaderOptions.d.ts
      strict: false,

      // 🔑 关键配置2: 错误拦截器 - 捕获并记录解析错误但不中断渲染
      // 即使 dicomParser 遇到序列解析错误,也允许使用部分解析的数据
      errorInterceptor: (error: any) => {
        console.warn('[DICOM加载器] ⚠️ 捕获到解析错误:', {
          exception: error?.error?.exception,
          message: error?.message,
          imageId: error?.imageId,
          hasDataSet: !!error?.error?.dataSet,
          errorKeys: error?.error ? Object.keys(error.error) : []
        });

        // 🔑 关键修复: 如果有部分数据（dataSet），就使用它！
        // MR 文件经常在解析私有序列时出错，但前面的数据（包括图像）已经解析成功
        if (error?.error?.dataSet) {
          console.warn('[DICOM加载器] 🔄 检测到部分解析数据（dataSet），将使用部分数据继续渲染');
          console.warn('[DICOM加载器] 📊 dataSet包含的元素:', {
            elementCount: error.error.dataSet.elements ? Object.keys(error.error.dataSet.elements).length : 0,
            hasPixelData: !!error.error.dataSet.elements?.x7fe00010,
            warnings: error.error.dataSet.warnings || []
          });

          // ⚠️ 重要：不抛出错误，让 Image Loader 使用部分数据
          // 返回 undefined 表示"警告但不中断"
          return;
        }

        console.error('[DICOM加载器] ❌ 无部分数据，这是真正的错误');
        // 如果没有部分数据，重新抛出错误
        throw error;
      },
    });
    console.log('[Cornerstone3D] DICOM图像加载器初始化完成（容错模式 - 支持私有序列 + 错误拦截）');

    // 3.5. 🔑 关键修复: 初始化压缩图像解码器
    // 背景: MR 文件可能封装了 JPEG/PNG 等压缩图像，需要对应的解码器
    // 参考: https://www.cornerstonejs.org/docs/concepts/cornerstone-core/imageLoader
    console.log('[Cornerstone3D] 开始初始化压缩图像解码器...');

    try {
      // 初始化各种压缩格式的解码器
      const { initializers } = cornerstoneDICOMImageLoader;

      // JPEG Baseline 8-bit (最常用) - Transfer Syntax: 1.2.840.10008.1.2.4.50
      // 注意: 某些解码器可能需要 WebAssembly 或 Web Workers
      const decoderPromises: Promise<void>[] = [];

      // 🔑 关键修复: 初始化 JPEG Baseline 8-bit (最常用的压缩格式)
      // MR 文件经常使用普通 JPEG 压缩，这是必需的！
      if (initializers.JPEGBaseline8Bit) {
        decoderPromises.push(
          initializers.JPEGBaseline8Bit().catch((err: any) => {
            console.warn('[解码器] JPEG Baseline 8-bit 初始化失败:', err.message);
          })
        );
      }

      // 尝试初始化 JPEG Baseline 12-bit
      if (initializers.JPEGBaseline12Bit) {
        decoderPromises.push(
          initializers.JPEGBaseline12Bit().catch((err: any) => {
            console.warn('[解码器] JPEG Baseline 12-bit 初始化失败（可选）:', err.message);
          })
        );
      }

      // 尝试初始化 JPEG Lossless
      if (initializers.JPEGLossless) {
        decoderPromises.push(
          initializers.JPEGLossless().catch((err: any) => {
            console.warn('[解码器] JPEG Lossless 初始化失败（可选）:', err.message);
          })
        );
      }

      // 尝试初始化 JPEG 2000
      if (initializers.JPEG2000) {
        decoderPromises.push(
          initializers.JPEG2000().catch((err: any) => {
            console.warn('[解码器] JPEG 2000 初始化失败（可选）:', err.message);
          })
        );
      }

      // 尝试初始化 JPEG-LS
      if (initializers.JPEGLS) {
        decoderPromises.push(
          initializers.JPEGLS().catch((err: any) => {
            console.warn('[解码器] JPEG-LS 初始化失败（可选）:', err.message);
          })
        );
      }

      // 尝试初始化 HTJ2K (高通量 JPEG 2000)
      if (initializers.HTJ2K) {
        decoderPromises.push(
          initializers.HTJ2K().catch((err: any) => {
            console.warn('[解码器] HTJ2K 初始化失败（可选）:', err.message);
          })
        );
      }

      // 等待所有解码器初始化完成（允许部分失败）
      await Promise.allSettled(decoderPromises);
      console.log('[Cornerstone3D] ✅ 压缩图像解码器初始化完成');
    } catch (error) {
      console.warn('[Cornerstone3D] ⚠️ 部分解码器初始化失败，但不影响基本功能:', error);
    }

    // 4. 初始化音量加载器 (参考官方样例)
    initVolumeLoader();
    console.log('[Cornerstone3D] 音量加载器初始化完成');

    // 5. 初始化核心渲染引擎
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

    // 6. 初始化工具组件
    // 对于平面DICOM查看，polySeg不是必需的，使用默认配置即可
    // 参考官方样例: example-repos/cornerstone3D/utils/demo/helpers/initDemo.ts
    await csToolsInit();
    console.log('[Cornerstone3D] 工具组件初始化完成');

    // 7. 标记初始化完成
    initialized = true;
    console.log('[Cornerstone3D] 初始化成功');

    // 8. 暴露核心API到全局（同步暴露）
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
export function ensureInitialization(): Promise<void> {
  if (initialized) {
    logCornerstoneInit('ensureInitialization', 'skip', 0, { reason: 'already_initialized' });
    console.log('[Cornerstone3D] ✅ 已初始化，直接使用');
    return cornerstoneInitPromise ?? Promise.resolve();
  }

  if (cornerstoneInitPromise) {
    logCornerstoneInit('ensureInitialization', 'reuse', 0, { reason: 'promise_cached' });
    return cornerstoneInitPromise;
  }

  /* c8 ignore next 4 */
  if (initializing) {
    logCornerstoneInit('ensureInitialization', 'reuse', 0, { reason: 'initializing_flag' });
    return cornerstoneInitPromise ?? Promise.resolve();
  }

  console.log('[Cornerstone3D] 🔄 未初始化，开始主动初始化...');
  const startTime = Date.now();
  initializing = true;
  logCornerstoneInit('ensureInitialization', 'start');

  cornerstoneInitPromise = (async () => {
    try {
      await initializeCornerstone();
      const duration = Date.now() - startTime;
      logCornerstoneInit('ensureInitialization', 'success', duration);
      console.log(`[Cornerstone3D] ✅ 初始化完成，耗时 ${duration}ms`);
    } catch (error) {
      const duration = Date.now() - startTime;
      logCornerstoneInit('ensureInitialization', 'error', duration, {
        message: error instanceof Error ? error.message : String(error)
      });
      console.error(`[Cornerstone3D] ❌ 初始化失败 (耗时 ${duration}ms):`, error);
      throw error;
    } finally {
      initializing = false;
      if (!initialized) {
        cornerstoneInitPromise = null;
        exposeCornerstoneInitPromise(null);
      }
    }
  })();

  exposeCornerstoneInitPromise(cornerstoneInitPromise);
  return cornerstoneInitPromise;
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
  initializing = false;
  cornerstoneInitPromise = null;
  exposeCornerstoneInitPromise(null);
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
