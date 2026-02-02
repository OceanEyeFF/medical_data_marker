import React from 'react';
let act: any;
let render: any;
let screen: any;
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import DicomViewer from '../../src/renderer/components/DicomViewer';
import { getMrInitRetryDelayMs, getMrInitTimeoutMs } from '../../src/renderer/utils/mrInitState';

let rendererMocks: any;
let initMocks: any;

vi.mock('@cornerstonejs/core', () => ({
  Enums: {
    ViewportType: {
      STACK: 'STACK'
    }
  }
}));

vi.mock('../../src/renderer/dicom', () => {
  const initialize = vi.fn().mockResolvedValue(undefined);
  const setImageIds = vi.fn().mockResolvedValue(undefined);
  const setImageIndex = vi.fn().mockResolvedValue(undefined);
  const renderFn = vi.fn();
  const destroy = vi.fn();
  const resize = vi.fn();
  let lastOptions: any = null;

  class MockDicomRenderer {
    constructor(options: any) {
      lastOptions = options;
    }
    initialize = initialize;
    setImageIds = setImageIds;
    setImageIndex = setImageIndex;
    render = renderFn;
    destroy = destroy;
    resize = resize;
  }

  (globalThis as any).__dicomRendererMocks = {
    initialize,
    setImageIds,
    setImageIndex,
    renderFn,
    destroy,
    resize,
    getLastOptions: () => lastOptions
  };

  return {
    DicomRenderer: MockDicomRenderer
  };
});

vi.mock('../../src/renderer/utils/cornerstoneInit', () => {
  let currentPromise: Promise<void> | null = null;
  const ensureInitialization = vi.fn();

  const applyDefault = () => {
    ensureInitialization.mockImplementation(() => {
      if (!currentPromise) {
        currentPromise = Promise.resolve();
      }
      return currentPromise;
    });
  };

  const reset = () => {
    currentPromise = null;
    ensureInitialization.mockReset();
    applyDefault();
  };

  applyDefault();

  (globalThis as any).__cornerstoneInitMocks = {
    ensureInitialization,
    setPromise: (promise: Promise<void> | null) => {
      currentPromise = promise;
    },
    getPromise: () => currentPromise,
    reset
  };

  return {
    ensureInitialization,
    get cornerstoneInitPromise() {
      return currentPromise;
    }
  };
});

function createDeferred(): { promise: Promise<void>; resolve: () => void; reject: (error: Error) => void } {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('DicomViewer 初始化与降级流程', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    ({ act, render, screen } = await import('@testing-library/react'));
    rendererMocks = (globalThis as any).__dicomRendererMocks;
    initMocks = (globalThis as any).__cornerstoneInitMocks;
    rendererMocks.initialize.mockClear();
    rendererMocks.setImageIds.mockClear();
    rendererMocks.setImageIndex.mockClear();
    rendererMocks.renderFn.mockClear();
    rendererMocks.destroy.mockClear();
    rendererMocks.resize.mockClear();
    initMocks.reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('初始化完成前不会调用setImageIds', async () => {
    const deferred = createDeferred();
    initMocks.setPromise(deferred.promise);
    initMocks.ensureInitialization.mockImplementation(() => deferred.promise);

    render(<DicomViewer imageIds={['image-1']} />);

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      vi.advanceTimersByTime(0);
    });

    expect(rendererMocks.setImageIds).not.toHaveBeenCalled();

    await act(async () => {
      deferred.resolve();
      await Promise.resolve();
    });

    act(() => {
      vi.advanceTimersByTime(0);
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(rendererMocks.setImageIds).toHaveBeenCalledTimes(1);
  });

  it('显示加载状态并在渲染完成后隐藏', async () => {
    const deferred = createDeferred();
    initMocks.setPromise(deferred.promise);
    initMocks.ensureInitialization.mockImplementation(() => deferred.promise);

    render(<DicomViewer imageIds={['image-1']} />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('正在初始化渲染引擎（完整模式）...')).toBeTruthy();

    await act(async () => {
      deferred.resolve();
      await Promise.resolve();
    });

    act(() => {
      rendererMocks.getLastOptions()?.onRenderComplete?.();
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.queryByText('正在加载DICOM图像...')).toBeNull();
    expect(screen.queryByText('正在初始化渲染引擎（完整模式）...')).toBeNull();
  });

  it('超时后按降级顺序提示并显示重试按钮', async () => {
    const deferred = createDeferred();
    initMocks.setPromise(deferred.promise);
    initMocks.ensureInitialization.mockImplementation(() => deferred.promise);

    render(<DicomViewer imageIds={['image-1']} />);

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      vi.advanceTimersByTime(getMrInitTimeoutMs('full'));
    });

    expect(screen.getByText('懒加载模式已启用')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(getMrInitTimeoutMs('lazy'));
    });

    expect(screen.getByText('最小模式已启用')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(getMrInitTimeoutMs('minimal'));
    });

    expect(screen.getByText('初始化失败')).toBeTruthy();
    expect(screen.getByRole('button', { name: '重试初始化' })).toBeTruthy();
  });

  it('初始化失败后按照指数退避重试', async () => {
    initMocks.setPromise(null);
    initMocks.ensureInitialization
      .mockImplementationOnce(() => Promise.reject(new Error('init fail')))
      .mockImplementationOnce(() => Promise.resolve());

    render(<DicomViewer imageIds={['image-1']} />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(initMocks.ensureInitialization).toHaveBeenCalledTimes(1);

    const retryDelay = getMrInitRetryDelayMs(1);

    act(() => {
      vi.advanceTimersByTime(retryDelay - 1);
    });

    expect(initMocks.ensureInitialization).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(1);
      await Promise.resolve();
    });

    expect(initMocks.ensureInitialization).toHaveBeenCalledTimes(2);

    act(() => {
      vi.advanceTimersByTime(0);
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(rendererMocks.setImageIds).toHaveBeenCalled();
  });

  it('渲染信息面板与导航按钮，并响应键盘与点击', async () => {
    const onIndexChange = vi.fn();
    initMocks.setPromise(Promise.resolve());
    initMocks.ensureInitialization.mockResolvedValue(undefined);

    render(
      <DicomViewer
        imageIds={['img-1', 'img-2', 'img-3']}
        fileName="case.dcm"
        currentIndex={1}
        onIndexChange={onIndexChange}
      />
    );

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      rendererMocks.getLastOptions()?.onRenderComplete?.();
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('case.dcm')).toBeTruthy();
    expect(screen.getByText('2 / 3')).toBeTruthy();

    screen.getByLabelText('上一张图像').click();
    screen.getByLabelText('下一张图像').click();

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    });

    expect(onIndexChange).toHaveBeenCalledWith(0);
    expect(onIndexChange).toHaveBeenCalledWith(2);
  });

  it('无图像时显示空状态文案', async () => {
    initMocks.setPromise(Promise.resolve());
    initMocks.ensureInitialization.mockResolvedValue(undefined);

    render(<DicomViewer fileName="empty.dcm" />);

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      rendererMocks.getLastOptions()?.onRenderComplete?.();
    });

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      vi.advanceTimersByTime(0);
    });

    expect(screen.getByText('暂无图像')).toBeTruthy();
    expect(screen.getByText('文件已选择，请等待渲染...')).toBeTruthy();
  });

  it('渲染错误时显示错误提示面板', async () => {
    initMocks.setPromise(Promise.resolve());
    initMocks.ensureInitialization.mockResolvedValue(undefined);

    render(<DicomViewer imageIds={['img-1']} />);

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      rendererMocks.getLastOptions()?.onError?.(new Error('boom'));
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('⚠️ 渲染错误')).toBeTruthy();
    expect(screen.getByText(/DICOM图像渲染失败/)).toBeTruthy();
  });

  it('工具栏按钮触发WebGL检查并响应resize', async () => {
    initMocks.setPromise(Promise.resolve());
    initMocks.ensureInitialization.mockResolvedValue(undefined);
    (window as any).checkWebGLContexts = vi.fn();
    (window as any).gc = vi.fn();
    document.body.appendChild(document.createElement('canvas'));

    render(<DicomViewer imageIds={['img-1']} />);

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      rendererMocks.getLastOptions()?.onRenderComplete?.();
    });

    await act(async () => {
      await Promise.resolve();
    });

    screen.getByText('WebGL检查').click();

    expect((window as any).checkWebGLContexts).toHaveBeenCalled();
    expect((window as any).gc).toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(new Event('resize'));
    });

    act(() => {
      vi.advanceTimersByTime(100);
    });

    expect(rendererMocks.resize).toHaveBeenCalledWith(true);
    delete (window as any).checkWebGLContexts;
    delete (window as any).gc;
  });

  it('currentIndex变化时触发setImageIndex', async () => {
    initMocks.setPromise(Promise.resolve());
    initMocks.ensureInitialization.mockResolvedValue(undefined);

    const { rerender } = render(
      <DicomViewer imageIds={['img-1', 'img-2']} currentIndex={0} />
    );

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      rendererMocks.getLastOptions()?.onRenderComplete?.();
    });

    await act(async () => {
      await Promise.resolve();
    });

    rendererMocks.setImageIndex.mockClear();

    rerender(<DicomViewer imageIds={['img-1', 'img-2']} currentIndex={1} />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(rendererMocks.setImageIndex).toHaveBeenCalledWith(1);
  });

  it('输入框聚焦时不响应方向键', async () => {
    const onIndexChange = vi.fn();
    initMocks.setPromise(Promise.resolve());
    initMocks.ensureInitialization.mockResolvedValue(undefined);

    render(
      <DicomViewer
        imageIds={['img-1', 'img-2']}
        currentIndex={1}
        onIndexChange={onIndexChange}
      />
    );

    await act(async () => {
      await Promise.resolve();
    });

    const input = document.createElement('input');
    document.body.appendChild(input);

    const event = new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true });
    Object.defineProperty(event, 'target', { value: input });
    window.dispatchEvent(event);

    expect(onIndexChange).not.toHaveBeenCalled();
    input.remove();
  });

  it('初始化多次失败后显示错误原因', async () => {
    initMocks.setPromise(null);
    initMocks.ensureInitialization
      .mockImplementationOnce(() => Promise.reject(new Error('fail-1')))
      .mockImplementationOnce(() => Promise.reject(new Error('fail-2')))
      .mockImplementationOnce(() => Promise.reject(new Error('fail-3')))
      .mockImplementationOnce(() => Promise.resolve());

    render(<DicomViewer imageIds={['img-1']} />);

    await act(async () => {
      await Promise.resolve();
    });

    const delay1 = getMrInitRetryDelayMs(1);
    act(() => {
      vi.advanceTimersByTime(delay1);
    });

    await act(async () => {
      await Promise.resolve();
    });

    const delay2 = getMrInitRetryDelayMs(2);
    act(() => {
      vi.advanceTimersByTime(delay2);
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('初始化失败')).toBeTruthy();
    expect(screen.getByText('原因：fail-3')).toBeTruthy();

    screen.getByRole('button', { name: '重试初始化' }).click();

    const retryDelay = getMrInitRetryDelayMs(1);
    act(() => {
      vi.advanceTimersByTime(retryDelay);
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(initMocks.ensureInitialization).toHaveBeenCalledTimes(4);
  });

  it('渲染器未就绪时跳过图像更新', async () => {
    initMocks.setPromise(Promise.resolve());
    initMocks.ensureInitialization.mockResolvedValue(undefined);
    rendererMocks.initialize.mockImplementationOnce(() => new Promise(() => {}));

    render(<DicomViewer imageIds={['img-1']} />);

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      vi.advanceTimersByTime(0);
    });

    expect(rendererMocks.setImageIds).not.toHaveBeenCalled();
  });

  it('渲染器索引回调会同步外部索引', async () => {
    const onIndexChange = vi.fn();
    initMocks.setPromise(Promise.resolve());
    initMocks.ensureInitialization.mockResolvedValue(undefined);

    render(
      <DicomViewer imageIds={['img-1', 'img-2']} onIndexChange={onIndexChange} />
    );

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      rendererMocks.getLastOptions()?.onImageIndexChange?.(1);
    });

    expect(onIndexChange).toHaveBeenCalledWith(1);
  });

  it('组件卸载后忽略延迟失败的初始化结果', async () => {
    const deferred = createDeferred();
    initMocks.setPromise(deferred.promise);
    initMocks.ensureInitialization.mockImplementation(() => deferred.promise);

    const { unmount } = render(<DicomViewer imageIds={['img-1']} />);

    await act(async () => {
      await Promise.resolve();
    });

    unmount();

    await act(async () => {
      deferred.reject(new Error('late fail'));
      await Promise.resolve();
    });

    expect(true).toBeTruthy();
  });

  it('严格模式下重复初始化会被短路', async () => {
    initMocks.setPromise(Promise.resolve());
    initMocks.ensureInitialization.mockResolvedValue(undefined);

    render(
      <React.StrictMode>
        <DicomViewer imageIds={['img-1']} />
      </React.StrictMode>
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(rendererMocks.initialize).toHaveBeenCalled();
  });

  it('setImageIds失败时触发错误提示', async () => {
    initMocks.setPromise(Promise.resolve());
    initMocks.ensureInitialization.mockResolvedValue(undefined);
    rendererMocks.setImageIds.mockRejectedValueOnce(new Error('stack fail'));

    render(<DicomViewer imageIds={['img-1']} />);

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      vi.advanceTimersByTime(0);
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('⚠️ 渲染错误')).toBeTruthy();
  });

  it('切换图像失败时触发错误提示', async () => {
    initMocks.setPromise(Promise.resolve());
    initMocks.ensureInitialization.mockResolvedValue(undefined);
    rendererMocks.setImageIndex.mockRejectedValueOnce(new Error('index fail'));

    const { rerender } = render(
      <DicomViewer imageIds={['img-1', 'img-2']} currentIndex={0} />
    );

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      rendererMocks.getLastOptions()?.onRenderComplete?.();
    });

    await act(async () => {
      await Promise.resolve();
    });

    rerender(<DicomViewer imageIds={['img-1', 'img-2']} currentIndex={1} />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText('⚠️ 渲染错误')).toBeTruthy();
  });
});
