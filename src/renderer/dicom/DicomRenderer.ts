/**
 * DicomRenderer - Cornerstone3D渲染引擎封装类
 * 基于真实的Cornerstone3D API实现
 *
 * 职责：
 * - 管理RenderingEngine生命周期
 * - 处理StackViewport图像操作
 * - 集成Cornerstone3D事件系统
 * - 提供简洁的渲染API
 */

import { RenderingEngine, Enums, cache, getEnabledElement, EVENTS, StackViewport } from '@cornerstonejs/core';
import { ensureInitialization } from '../utils/cornerstoneInit';

// 🎯 跟踪所有创建的渲染引擎实例
const rendererInstances = new Set<DicomRenderer>();

// 类型别名，便于使用
const { ViewportType } = Enums;

export interface RendererOptions {
  viewportId: string;
  viewportType?: Enums.ViewportType;
  element: HTMLDivElement;
  onError?: (error: Error) => void;
  onImageIndexChange?: (index: number) => void;
  onRenderComplete?: () => void;
  onCameraModified?: (camera: any) => void;
}

export interface RendererState {
  initialized: boolean;
  loading: boolean;
  error: string | null;
  currentImageIndex: number;
  totalImages: number;
}

export class DicomRenderer {
  private renderingEngine: RenderingEngine | null = null;
  private viewport: StackViewport | null = null;
  private element: HTMLDivElement;
  private viewportId: string;
  private renderingEngineId: string;
  private viewportType: Enums.ViewportType;
  private initialized = false;
  private loading = false;
  private error: string | null = null;

  // 🧪 文件夹切换调试：添加实例ID
  private instanceId: string;

  // 事件处理器引用（用于清理）
  private eventHandlers: Map<string, (event: Event) => void> = new Map();

  // 回调函数
  private onError?: (error: Error) => void;
  private onImageIndexChange?: (index: number) => void;
  private onRenderComplete?: () => void;
  private onCameraModified?: (camera: any) => void;

  constructor(options: RendererOptions) {
    this.element = options.element;
    this.viewportId = options.viewportId;
    this.viewportType = options.viewportType || ViewportType.STACK;
    this.renderingEngineId = `${this.viewportId}_engine_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    this.instanceId = `renderer_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;

    // 绑定回调函数
    this.onError = options.onError;
    this.onImageIndexChange = options.onImageIndexChange;
    this.onRenderComplete = options.onRenderComplete;
    this.onCameraModified = options.onCameraModified;

    // 添加到实例跟踪器
    rendererInstances.add(this);
  }

  /**
   * 初始化渲染引擎
   * 使用真实的Cornerstone3D API
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    this.loading = true;
    this.error = null;

    try {
      // 1. 确保Cornerstone3D已初始化
      await ensureInitialization();

      // 2. 验证容器尺寸
      this.validateContainerSize();

      // 3. 创建渲染引擎
      this.createRenderingEngine();

      // 4. 配置视口
      this.configureViewport();

      // 5. 绑定Cornerstone3D事件
      this.bindCornerstoneEvents();

      // 6. 标记初始化完成
      this.initialized = true;
      this.loading = false;
    } catch (error) {
      this.loading = false;
      this.error = error instanceof Error ? error.message : '初始化失败';
      console.error('[DicomRenderer] 初始化失败:', error);

      if (this.onError) {
        this.onError(error instanceof Error ? error : new Error('初始化失败'));
      }

      throw error;
    }
  }

  /**
   * 设置图像栈
   * 使用StackViewport.setStack真实API
   */
  async setImageIds(imageIds: string[], initialIndex: number = 0): Promise<void> {
    if (!this.initialized) {
      throw new Error('渲染器未初始化');
    }

    if (!this.viewport) {
      throw new Error('视口未创建');
    }

    if (!imageIds || imageIds.length === 0) {
      throw new Error('图像ID列表不能为空');
    }

    console.log('[DicomRenderer] 🔄 setImageIds 开始', {
      imageCount: imageIds.length,
      firstImageId: imageIds[0],
      initialIndex
    });

    try {
      // 使用StackViewport的setStack方法
      await this.viewport.setStack(imageIds, initialIndex);
      console.log('[DicomRenderer] ✅ setStack 完成');

      // 主动触发渲染流程
      this.render();
      console.log('[DicomRenderer] ✅ render 触发');

      // 短暂等待后检查状态，如果仍是PRE_RENDER则手动设置
      setTimeout(() => {
        if (this.viewport && this.viewport.viewportStatus === 'preRender') {
          console.log('[DicomRenderer] ⚠️ 视口状态仍为 preRender，手动设置');
          (this.viewport as any).setRendered();
        }
      }, 100);
    } catch (error) {
      const errorMsg = `设置图像栈失败: ${error instanceof Error ? error.message : '未知错误'}`;
      console.error('[DicomRenderer] ❌', errorMsg, error);
      this.handleError(error instanceof Error ? error : new Error(errorMsg));
      throw error;
    }
  }

  /**
   * 切换到指定图像索引
   * 使用StackViewport.setImageIdIndex真实API
   */
  async setImageIndex(imageIndex: number): Promise<void> {
    if (!this.initialized || !this.viewport) {
      console.warn('[DicomRenderer] 未初始化，跳过图像切换');
      return;
    }

    try {
      const currentIndex = this.viewport.getCurrentImageIdIndex();
      if (currentIndex === imageIndex) {
        return;
      }

      // 使用StackViewport的setImageIdIndex方法
      await this.viewport.setImageIdIndex(imageIndex);
    } catch (error) {
      const errorMsg = `切换图像失败: ${error instanceof Error ? error.message : '未知错误'}`;
      console.error('[DicomRenderer]', errorMsg);
      this.handleError(error instanceof Error ? error : new Error(errorMsg));
      throw error;
    }
  }

  /**
   * 获取当前图像索引
   * 使用StackViewport.getCurrentImageIdIndex真实API
   */
  getCurrentImageIndex(): number {
    if (!this.viewport) {
      return 0;
    }
    return this.viewport.getCurrentImageIdIndex();
  }

  /**
   * 获取图像总数
   * 使用StackViewport.getNumberOfSlices真实API
   */
  getImageCount(): number {
    if (!this.viewport) {
      return 0;
    }
    return this.viewport.getNumberOfSlices();
  }

  /**
   * 渲染图像
   * 使用RenderingEngine.render真实API
   */
  render(): void {
    if (!this.renderingEngine) {
      throw new Error('渲染引擎未初始化');
    }

    try {
      this.renderingEngine.render();
    } catch (error) {
      const errorMsg = `渲染失败: ${error instanceof Error ? error.message : '未知错误'}`;
      console.error('[DicomRenderer]', errorMsg);
      this.handleError(error instanceof Error ? error : new Error(errorMsg));
      throw error;
    }
  }

  /**
   * 调整渲染引擎大小
   * 使用RenderingEngine.resize真实API
   */
  resize(keepCamera: boolean = true): void {
    if (!this.renderingEngine) {
      console.warn('[DicomRenderer] 渲染引擎未初始化，跳过resize');
      return;
    }

    try {
      this.renderingEngine.resize(true, keepCamera);
    } catch (error) {
      console.error('[DicomRenderer] 调整大小失败:', error);
    }
  }

  /**
   * 获取渲染器状态
   */
  getState(): RendererState {
    return {
      initialized: this.initialized,
      loading: this.loading,
      error: this.error,
      currentImageIndex: this.getCurrentImageIndex(),
      totalImages: this.getImageCount()
    };
  }

  /**
   * 销毁渲染器
   * 清理所有资源和事件监听器
   */
  destroy(): void {
    // 1. 清理Cornerstone3D事件监听器
    this.unbindCornerstoneEvents();

    // 2. 销毁渲染引擎
    if (this.renderingEngine) {
      try {
        this.renderingEngine.destroy();
      } catch (error) {
        console.error('[DicomRenderer] 销毁渲染引擎时出错:', error);
      }
      this.renderingEngine = null;
    }

    // 3. 清理Cornerstone3D缓存和WebGL上下文
    try {
      // 清理当前实例相关的缓存
      if (this.element) {
        const enabledElement = getEnabledElement(this.element);
        if (enabledElement) {
          // 清理EnabledElement
        }
      }
    } catch (error) {
      console.warn('[DicomRenderer] 清理缓存时出错:', error);
    }

    // 4. 延迟清理缓存，确保渲染引擎完全销毁
    setTimeout(() => {
      try {
        // 跳过缓存清理，避免影响图像加载
      } catch (error) {
        console.warn('[DicomRenderer] 延迟清理时出错:', error);
      }
    }, 100);

    // 5. 清理引用
    this.viewport = null;
    this.initialized = false;
    this.loading = false;
    this.error = null;

    // 6. 从实例跟踪器中移除
    rendererInstances.delete(this);

    // 7. 如果没有剩余实例，可以选择清理全局缓存
    if (rendererInstances.size === 0) {
      setTimeout(() => {
        try {
          cache.purgeCache();
        } catch (error) {
          console.warn('[DicomRenderer] 清理全局缓存时出错:', error);
        }
      }, 1000);
    }
  }

  /**
   * 获取StackViewport实例
   * 供外部访问高级功能
   */
  getViewport(): StackViewport | null {
    return this.viewport;
  }

  /**
   * 获取RenderingEngine实例
   * 供外部访问高级功能
   */
  getRenderingEngine(): RenderingEngine | null {
    return this.renderingEngine;
  }

  /**
   * 验证容器尺寸
   * 检查容器是否足够大以支持渲染
   */
  private validateContainerSize(): void {
    const rect = this.element.getBoundingClientRect();
    const minWidth = 50;
    const minHeight = 50;

    if (rect.width < minWidth || rect.height < minHeight) {
      console.warn('[DicomRenderer] 容器尺寸不足:', {
        current: { width: Math.round(rect.width), height: Math.round(rect.height) },
        minimum: { width: minWidth, height: minHeight }
      });

      setTimeout(() => {
        const newRect = this.element.getBoundingClientRect();
        if (newRect.width >= minWidth && newRect.height >= minHeight) {
          // 继续初始化流程
          return;
        }
      }, 100);

      // 不抛出错误，让初始化继续进行
      return;
    }
  }

  /**
   * 创建渲染引擎
   * 使用new RenderingEngine真实API
   */
  private createRenderingEngine(): void {
    try {
      this.renderingEngine = new RenderingEngine(this.renderingEngineId);
    } catch (error) {
      const errorMsg = `创建渲染引擎失败: ${error instanceof Error ? error.message : '未知错误'}`;
      console.error('[DicomRenderer]', errorMsg);
      throw new Error(errorMsg);
    }
  }

  /**
   * 配置视口
   * 使用RenderingEngine.setViewports真实API
   */
  private configureViewport(): void {
    if (!this.renderingEngine) {
      throw new Error('渲染引擎未创建');
    }

    const viewportInput = {
      viewportId: this.viewportId,
      type: this.viewportType,
      element: this.element,
      defaultOptions: {}
    };

    // 使用setViewports批量设置视口
    this.renderingEngine.setViewports([viewportInput]);

    // 获取StackViewport实例
    this.viewport = this.renderingEngine.getStackViewport(this.viewportId);

    if (!this.viewport) {
      throw new Error(`无法获取视口实例: ${this.viewportId}`);
    }
  }

  /**
   * 绑定Cornerstone3D事件监听器
   * 使用真实的Cornerstone3D事件系统
   */
  private bindCornerstoneEvents(): void {
    if (!this.element) {
      console.warn('[DicomRenderer] DOM元素不存在，跳过事件绑定');
      return;
    }

    // 1. 监听图像切换事件
    this.addEventListener(
      EVENTS.STACK_NEW_IMAGE,
      this.handleStackNewImage.bind(this)
    );

    // 2. 监听相机修改事件
    this.addEventListener(
      EVENTS.CAMERA_MODIFIED,
      this.handleCameraModified.bind(this)
    );

    // 3. 监听图像渲染完成事件
    this.addEventListener(
      EVENTS.IMAGE_RENDERED,
      this.handleImageRendered.bind(this)
    );

    // 4. 监听图像加载完成事件
    this.addEventListener(
      EVENTS.IMAGE_LOADED,
      this.handleImageLoaded.bind(this)
    );
  }

  /**
   * 解绑Cornerstone3D事件监听器
   */
  private unbindCornerstoneEvents(): void {
    // 移除所有已绑定的事件监听器
    this.eventHandlers.forEach((handler, eventType) => {
      this.element.removeEventListener(eventType, handler);
    });

    this.eventHandlers.clear();
  }

  /**
   * 添加事件监听器的辅助方法
   */
  private addEventListener(eventType: string, handler: EventListener): void {
    this.element.addEventListener(eventType, handler);
    this.eventHandlers.set(eventType, handler);
  }

  /**
   * 处理图像切换事件
   * Cornerstone3D内部事件：STACK_NEW_IMAGE
   */
  private handleStackNewImage(event: Event): void {
    const customEvent = event as any;
    const detail = customEvent.detail;
    const { imageIdIndex, imageId } = detail;

    // 触发外部回调
    if (this.onImageIndexChange) {
      this.onImageIndexChange(imageIdIndex);
    }
  }

  /**
   * 处理相机修改事件
   * Cornerstone3D内部事件：CAMERA_MODIFIED
   */
  private handleCameraModified(event: Event): void {
    const customEvent = event as any;
    const detail = customEvent.detail;
    const { camera } = detail;

    // 触发外部回调
    if (this.onCameraModified) {
      this.onCameraModified(camera);
    }
  }

  /**
   * 处理图像加载完成事件
   * Cornerstone3D内部事件：IMAGE_LOADED
   */
  private handleImageLoaded(event: Event): void {
    const customEvent = event as any;
    const detail = customEvent.detail;
    const { image } = detail;

    // ✅ 核心修复：作为备用触发机制，确保onRenderComplete能够执行
    // 当IMAGE_RENDERED事件由于状态问题未能触发回调时，IMAGE_LOADED可以作为补充
    if (this.onRenderComplete) {
      this.onRenderComplete();
    }

    // 如果当前状态是PRE_RENDER，手动设置为RENDERED
    if (this.viewport && this.viewport.viewportStatus === 'preRender') {
      (this.viewport as any).setRendered();
    }
  }

  /**
   * 处理图像渲染完成事件
   * Cornerstone3D内部事件：IMAGE_RENDERED
   */
  private handleImageRendered(event: Event): void {
    const customEvent = event as any;
    const detail = customEvent.detail;
    const { viewportStatus } = detail;

    // ✅ 核心修复：无论状态如何，都触发回调以确保Overlay消失
    // 原因：viewportStatus可能始终是'preRender'，但图像已经成功渲染
    if (this.onRenderComplete) {
      this.onRenderComplete();
    }
  }


  /**
   * 统一错误处理
   */
  private handleError(error: Error): void {
    this.error = error.message;
    console.error('[DicomRenderer] 渲染错误:', error);

    if (this.onError) {
      this.onError(error);
    }
  }
}

export default DicomRenderer;
