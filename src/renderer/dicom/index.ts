/**
 * DICOM模块统一导出
 * 导出DicomRenderer、ToolManager及相关类型
 */

export { default as DicomRenderer } from './DicomRenderer';
export type {
  RendererOptions,
  RendererState
} from './DicomRenderer';

export { default as ToolManager } from './ToolManager';
export type {
  ToolConfig,
  ToolManagerOptions
} from './ToolManager';

export type {
  Enums
} from '@cornerstonejs/core';

export type {
  EventHandler,
  ToolState,
  RenderState,
  ImageInfo,
  CameraInfo,
  RendererCallbacks,
  KeyboardShortcuts,
  ToolConfiguration,
  PreloadConfig,
  PerformanceConfig,
  DicomViewerConfig,
  StackNewImageEventDetail,
  CameraModifiedEventDetail,
  ImageRenderedEventDetail,
  ToolActivatedEventDetail,
  ToolDeactivatedEventDetail,
  DebugInfo,
  PerformanceStats,
  ErrorType,
  ViewerError,
  DEFAULT_CONFIG
} from './interfaces';
