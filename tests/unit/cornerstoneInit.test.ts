import { promises as fs } from 'fs';
import path from 'path';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

const coreMocks = vi.hoisted(() => ({
  init: vi.fn().mockResolvedValue(undefined),
  getWebWorkerManager: vi.fn(),
  setPreferSizeOverAccuracy: vi.fn(),
  cache: {
    getImage: vi.fn()
  },
  metaData: {
    addProvider: vi.fn()
  },
  volumeLoader: {
    registerUnknownVolumeLoader: vi.fn(),
    registerVolumeLoader: vi.fn()
  },
  cornerstoneStreamingImageVolumeLoader: {},
  cornerstoneStreamingDynamicImageVolumeLoader: {},
  utilities: {
    calibratedPixelSpacingMetadataProvider: {
      get: vi.fn()
    }
  }
}));

const toolsMocks = vi.hoisted(() => ({
  init: vi.fn().mockResolvedValue(undefined)
}));

const dicomLoaderMocks = vi.hoisted(() => ({
  init: vi.fn(),
  initializers: {
    JPEGBaseline12Bit: vi.fn().mockResolvedValue(undefined),
    JPEGLossless: vi.fn().mockResolvedValue(undefined),
    JPEG2000: vi.fn().mockResolvedValue(undefined),
    JPEGLS: vi.fn().mockResolvedValue(undefined),
    HTJ2K: vi.fn().mockResolvedValue(undefined)
  },
  wadouri: {
    loadImage: vi.fn().mockResolvedValue({
      promise: Promise.resolve(),
      cancelFn: vi.fn()
    })
  }
}));

const dicomParserMocks = vi.hoisted(() => ({
  parseDicom: vi.fn()
}));

const ptScalingMetaDataProviderMock = vi.hoisted(() => ({
  get: vi.fn()
}));

vi.mock('@cornerstonejs/core', () => coreMocks);
vi.mock('@cornerstonejs/tools', () => toolsMocks);
vi.mock('@cornerstonejs/dicom-image-loader', () => ({
  default: dicomLoaderMocks
}));
vi.mock('dicom-parser', () => ({
  default: dicomParserMocks
}));
vi.mock('../../src/renderer/utils/ptScalingMetaDataProvider', () => ({
  default: ptScalingMetaDataProviderMock
}));

import * as cornerstoneInit from '../../src/renderer/utils/cornerstoneInit';

describe('cornerstoneInit 单例与初始化流程', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    coreMocks.init.mockResolvedValue(undefined);
    toolsMocks.init.mockResolvedValue(undefined);
    dicomLoaderMocks.init.mockImplementation(() => undefined);
    dicomLoaderMocks.initializers.JPEGBaseline12Bit.mockImplementation(() => Promise.resolve());
    dicomLoaderMocks.initializers.JPEGLossless.mockImplementation(() => Promise.resolve());
    dicomLoaderMocks.initializers.JPEG2000.mockImplementation(() => Promise.resolve());
    dicomLoaderMocks.initializers.JPEGLS.mockImplementation(() => Promise.resolve());
    dicomLoaderMocks.initializers.HTJ2K.mockImplementation(() => Promise.resolve());
    cornerstoneInit.resetCornerstone();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应该缓存初始化Promise并暴露到window', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const firstPromise = cornerstoneInit.ensureInitialization();
    const secondPromise = cornerstoneInit.ensureInitialization();

    expect(firstPromise).toBe(secondPromise);
    expect(cornerstoneInit.cornerstoneInitPromise).toBe(firstPromise);
    expect(window.__cornerstoneInitPromise).toBe(firstPromise);

    await firstPromise;

    expect(coreMocks.init).toHaveBeenCalledTimes(1);
    expect(toolsMocks.init).toHaveBeenCalledTimes(1);
    expect(
      logSpy.mock.calls.some(([message]) => String(message).includes('[CornerstoneInit]'))
    ).toBe(true);

    await cornerstoneInit.ensureInitialization();
    expect(coreMocks.init).toHaveBeenCalledTimes(1);
  });

  it('并发初始化期间只触发一次核心初始化', async () => {
    let resolveInit!: () => void;
    const initPromise = new Promise<void>((resolve) => {
      resolveInit = resolve;
    });

    coreMocks.init.mockImplementationOnce(() => initPromise);

    const firstPromise = cornerstoneInit.ensureInitialization();
    const secondPromise = cornerstoneInit.ensureInitialization();

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(firstPromise).toBe(secondPromise);
    expect(coreMocks.init).toHaveBeenCalledTimes(1);

    resolveInit();
    await firstPromise;
  });

  it('初始化失败会向所有调用者传播拒绝', async () => {
    toolsMocks.init.mockRejectedValueOnce(new Error('init fail'));

    const firstPromise = cornerstoneInit.ensureInitialization();
    const secondPromise = cornerstoneInit.ensureInitialization();

    await expect(firstPromise).rejects.toThrow('init fail');
    await expect(secondPromise).rejects.toThrow('init fail');
  });

  it('渲染引擎失败时会启用备用配置', async () => {
    coreMocks.init.mockRejectedValueOnce(new Error('webgl fail'));
    dicomLoaderMocks.initializers.JPEGLossless.mockImplementationOnce(() => {
      throw new Error('decoder fail');
    });

    await cornerstoneInit.ensureInitialization();

    expect(coreMocks.init).toHaveBeenCalledTimes(2);
    expect(cornerstoneInit.isCornerstoneInitialized()).toBe(true);
  });

  it('初始化耗时记录应小于1000ms', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const nowSpy = vi.spyOn(Date, 'now');
    let now = 1000;
    nowSpy.mockImplementation(() => now);

    coreMocks.init.mockImplementationOnce(async () => {
      now = 1500;
      return undefined;
    });

    await cornerstoneInit.ensureInitialization();

    const durationLogs = logSpy.mock.calls
      .map(([message]) => String(message))
      .filter((message) => message.includes('[CornerstoneInit]'))
      .map((message) => {
        try {
          return JSON.parse(message.replace('[CornerstoneInit] ', ''));
        } catch {
          return null;
        }
      })
      .filter((payload) => payload?.status === 'success');

    expect(durationLogs[0]?.duration).toBeLessThan(1000);

    nowSpy.mockRestore();
    logSpy.mockRestore();
  });

  it('可选解码器Promise拒绝时应记录告警并触发peerImport', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    coreMocks.init.mockImplementation(async (options: any) => {
      await options.peerImport('dicom-microscopy-viewer');
      await options.peerImport('unknown-module');
      return undefined;
    });

    dicomLoaderMocks.initializers.JPEGBaseline12Bit.mockImplementationOnce(() => Promise.reject(new Error('baseline fail')));
    dicomLoaderMocks.initializers.JPEGLossless.mockImplementationOnce(() => Promise.reject(new Error('lossless fail')));
    dicomLoaderMocks.initializers.JPEG2000.mockImplementationOnce(() => Promise.reject(new Error('jpeg2000 fail')));
    dicomLoaderMocks.initializers.JPEGLS.mockImplementationOnce(() => Promise.reject(new Error('jpegls fail')));
    dicomLoaderMocks.initializers.HTJ2K.mockImplementationOnce(() => Promise.reject(new Error('htj2k fail')));

    const moduleDir = path.join(process.cwd(), 'node_modules', 'dicom-microscopy-viewer');
    await fs.mkdir(moduleDir, { recursive: true });
    await fs.writeFile(
      path.join(moduleDir, 'package.json'),
      JSON.stringify({ name: 'dicom-microscopy-viewer', version: '0.0.0', type: 'module', main: './index.js' })
    );
    await fs.writeFile(path.join(moduleDir, 'index.js'), 'export default { mocked: true };');

    try {
      await cornerstoneInit.ensureInitialization();
    } finally {
      await fs.rm(moduleDir, { recursive: true, force: true });
    }

    const warnMessages = warnSpy.mock.calls.map(([message]) => String(message));
    expect(warnMessages.some((message) => message.includes('JPEG Baseline 12-bit'))).toBe(true);
    expect(warnMessages.some((message) => message.includes('JPEG Lossless'))).toBe(true);
    expect(warnMessages.some((message) => message.includes('JPEG 2000'))).toBe(true);
    expect(warnMessages.some((message) => message.includes('JPEG-LS'))).toBe(true);
    expect(warnMessages.some((message) => message.includes('HTJ2K'))).toBe(true);

    const loaderOptions = dicomLoaderMocks.init.mock.calls[0]?.[0];
    loaderOptions?.errorInterceptor?.({ error: { exception: 'parse fail' }, imageId: 'image-1' });

    warnSpy.mockRestore();
  });

  it('未提供解码器时应跳过对应分支', async () => {
    const originalInitializers = dicomLoaderMocks.initializers;
    dicomLoaderMocks.initializers = {};

    await cornerstoneInit.ensureInitialization();

    expect(coreMocks.init).toHaveBeenCalled();

    dicomLoaderMocks.initializers = originalInitializers;
  });

  it('window 不存在时应跳过全局暴露', async () => {
    const originalWindow = (globalThis as any).window;
    const originalDocument = (globalThis as any).document;

    (globalThis as any).window = undefined;
    (globalThis as any).document = undefined;

    try {
      await cornerstoneInit.ensureInitialization();
    } finally {
      (globalThis as any).window = originalWindow;
      (globalThis as any).document = originalDocument;
    }
  });

  it('初始化失败后应清理Promise并允许重试', async () => {
    toolsMocks.init.mockRejectedValueOnce(new Error('tools fail'));

    await expect(cornerstoneInit.ensureInitialization()).rejects.toThrow('tools fail');
    expect(cornerstoneInit.cornerstoneInitPromise).toBeNull();
    expect(window.__cornerstoneInitPromise).toBeNull();

    toolsMocks.init.mockResolvedValueOnce(undefined);

    await cornerstoneInit.ensureInitialization();

    expect(toolsMocks.init).toHaveBeenCalledTimes(2);
    expect(cornerstoneInit.isCornerstoneInitialized()).toBe(true);
  });

  it('调试工具与解析器包装器应正常工作', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    await cornerstoneInit.ensureInitialization();

    const external = (dicomLoaderMocks as any).external;
    expect(external?.dicomParser?.parseDicom).toBeTypeOf('function');

    const partialError: any = new Error('partial');
    partialError.exception = 'item tag (FFFE,E000) not found';
    partialError.dataSet = { ok: true };
    dicomParserMocks.parseDicom.mockImplementationOnce(() => {
      throw partialError;
    });

    const dataSet = external.dicomParser.parseDicom(new Uint8Array([1]), {});
    expect(dataSet).toBe(partialError.dataSet);

    const fatalError = new Error('fatal');
    dicomParserMocks.parseDicom.mockImplementationOnce(() => {
      throw fatalError;
    });

    expect(() => external.dicomParser.parseDicom(new Uint8Array([1]), {})).toThrow('fatal');

    coreMocks.cache.getImage.mockImplementationOnce(() => {
      throw new Error('cache fail');
    });

    const cacheResult = cornerstoneInit.checkImageInCache('image-1');
    expect(cacheResult.inCache).toBe(false);
    expect(cacheResult.error).toContain('cache fail');

    coreMocks.cache.getImage.mockImplementationOnce(() => {
      throw 'cache fail string';
    });

    const cacheResultString = cornerstoneInit.checkImageInCache('image-1b');
    expect(cacheResultString.inCache).toBe(false);
    expect(cacheResultString.error).toContain('cache fail string');

    const cachedImage = {
      rows: 1,
      columns: 1,
      getPixelData: () => new Uint8Array([1]),
      minPixelValue: 0,
      maxPixelValue: 1,
      windowCenter: 0,
      windowWidth: 1
    };

    coreMocks.cache.getImage.mockReturnValueOnce(cachedImage);

    const cacheHit = cornerstoneInit.checkImageInCache('image-2');
    expect(cacheHit.inCache).toBe(true);
    expect(cacheHit.image).toBe(cachedImage);

    coreMocks.cache.getImage.mockReturnValueOnce(cachedImage);

    const hitResult = await cornerstoneInit.debugLoadImage('image-hit');
    expect(hitResult).toBe(cachedImage);

    const loadedImage = {
      rows: 2,
      columns: 2,
      getPixelData: () => new Uint8Array([1]),
      minPixelValue: 0,
      maxPixelValue: 1,
      windowCenter: 0,
      windowWidth: 1
    };

    coreMocks.cache
      .getImage
      .mockReturnValueOnce(null)
      .mockReturnValueOnce(loadedImage);

    const missResult = await cornerstoneInit.debugLoadImage('image-miss');
    expect(missResult).toBe(loadedImage);

    dicomLoaderMocks.wadouri.loadImage.mockResolvedValueOnce(undefined);
    coreMocks.cache
      .getImage
      .mockReturnValueOnce(null)
      .mockReturnValueOnce(undefined);

    const emptyResult = await cornerstoneInit.debugLoadImage('image-empty');
    expect(emptyResult).toBeUndefined();

    const listResult = cornerstoneInit.listCachedImages();
    expect(listResult.count).toBe(0);

    logSpy.mockImplementationOnce(() => {
      throw new Error('log fail');
    });

    const listErrorResult = cornerstoneInit.listCachedImages();
    expect(listErrorResult.count).toBe(0);

    cornerstoneInit.enablePreferSizeOverAccuracy(true);
    expect(coreMocks.setPreferSizeOverAccuracy).toHaveBeenCalledWith(true);

    cornerstoneInit.resetCornerstone();
    expect(cornerstoneInit.isCornerstoneInitialized()).toBe(false);

    logSpy.mockRestore();
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });
});
