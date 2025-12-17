/**
 * DICOM模块类型定义
 * 统一导出所有DicomRenderer和ToolManager相关的类型
 */

import { Enums } from '@cornerstonejs/core';

// 重新导出Cornerstone3D的Enums类型
export { Enums };

// DicomRenderer相关类型
export type {
  RendererOptions,
  RendererState
} from './DicomRenderer';

// ToolManager相关类型
export type {
  ToolConfig,
  ToolManagerOptions
} from './ToolManager';

// 事件处理器类型
export type EventHandler<T = any> = (event: CustomEvent<T>) => void;

// 工具状态
export interface ToolState {
  activeTool: string | null;
  availableTools: string[];
  initialized: boolean;
}

// 渲染状态
export interface RenderState {
  status: 'idle' | 'initializing' | 'loading' | 'rendering' | 'error' | 'ready';
  progress: number; // 0-100
  error: string | null;
}

// 图像信息
export interface ImageInfo {
  currentIndex: number;
  totalImages: number;
  currentImageId: string | null;
  fileName: string | null;
}

// 相机信息
export interface CameraInfo {
  position: [number, number, number];
  focalPoint: [number, number, number];
  zoom: number;
}

// 回调函数类型
export interface RendererCallbacks {
  onError?: (error: Error) => void;
  onImageIndexChange?: (index: number) => void;
  onRenderComplete?: () => void;
  onCameraModified?: (camera: CameraInfo) => void;
  onStateChange?: (state: RenderState) => void;
}

// 快捷键配置
export interface KeyboardShortcuts {
  previousImage?: string; // 默认: 'ArrowLeft'
  nextImage?: string;     // 默认: 'ArrowRight'
  zoomIn?: string;        // 默认: '+'
  zoomOut?: string;       // 默认: '-'
  resetCamera?: string;   // 默认: 'r'
}

// 工具配置
export interface ToolConfiguration {
  name: string;
  shortcut?: string;
  bindings?: Array<{
    mouseButton?: number;
    modifierKey?: string;
  }>;
}

// 预加载配置
export interface PreloadConfig {
  enabled: boolean;
  batchSize: number; // 同时预加载的图像数量
  priority: number;  // 预加载优先级
}

// 性能配置
export interface PerformanceConfig {
  enableCaching: boolean;
  maxCacheSize: number;
  preloadEnabled: boolean;
  debounceMs: number;
}

// 完整的渲染器配置
export interface DicomViewerConfig {
  viewportId: string;
  viewportType?: Enums.ViewportType;
  element: HTMLDivElement;
  callbacks?: RendererCallbacks;
  keyboardShortcuts?: KeyboardShortcuts;
  toolConfig?: ToolConfiguration[];
  preloadConfig?: PreloadConfig;
  performanceConfig?: PerformanceConfig;
}

// 事件详情类型
export interface StackNewImageEventDetail {
  imageId: string;
  imageIdIndex: number;
  viewportId: string;
  renderingEngineId: string;
}

export interface CameraModifiedEventDetail {
  previousCamera: CameraInfo;
  camera: CameraInfo;
  viewportId: string;
  renderingEngineId: string;
}

export interface ImageRenderedEventDetail {
  viewportId: string;
  renderingEngineId: string;
  status: string; // 'RENDERED' | 'NEEDS_RENDER' | 'ERROR'
}

// 工具事件类型
export interface ToolActivatedEventDetail {
  toolName: string;
  toolGroupId: string;
  viewportId: string;
}

export interface ToolDeactivatedEventDetail {
  toolName: string;
  toolGroupId: string;
  viewportId: string;
}

// 调试信息
export interface DebugInfo {
  renderingEngineId: string | null;
  viewportId: string | null;
  initialized: boolean;
  currentImageIndex: number;
  totalImages: number;
  activeTool: string | null;
  eventListenersCount: number;
}

// 统计信息
export interface PerformanceStats {
  initTime: number;        // 初始化耗时
  renderTime: number;      // 渲染耗时
  imageLoadTime: number;   // 图像加载耗时
  cacheHitRate: number;    // 缓存命中率
  memoryUsage: number;     // 内存使用量
}

// 错误类型
export enum ErrorType {
  INITIALIZATION_FAILED = 'INITIALIZATION_FAILED',
  RENDER_FAILED = 'RENDER_FAILED',
  IMAGE_LOAD_FAILED = 'IMAGE_LOAD_FAILED',
  TOOL_INIT_FAILED = 'TOOL_INIT_FAILED',
  CONTAINER_TOO_SMALL = 'CONTAINER_TOO_SMALL',
  INVALID_IMAGE_ID = 'INVALID_IMAGE_ID',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR'
}

export interface ViewerError {
  type: ErrorType;
  message: string;
  details?: any;
  timestamp: number;
}

// 导出默认配置
export const DEFAULT_CONFIG = {
  viewportType: Enums.ViewportType.STACK,
  keyboardShortcuts: {
    previousImage: 'ArrowLeft',
    nextImage: 'ArrowRight',
    zoomIn: '+',
    zoomOut: '-',
    resetCamera: 'r'
  },
  preloadConfig: {
    enabled: true,
    batchSize: 10,
    priority: 1
  },
  performanceConfig: {
    enableCaching: true,
    maxCacheSize: 512, // MB
    preloadEnabled: true,
    debounceMs: 100
  }
} as const;
