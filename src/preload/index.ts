const electron = require('electron');
const contextBridge = electron.contextBridge;
const ipcRenderer = electron.ipcRenderer;

// ✅ 导入类型定义以提升类型安全
import type { DeleteProgress, DeleteResult, CaseInfo } from '../types/fileSystem';

/**
 * IPC communication error class
 */
class ElectronAPIError extends Error {
  code: string;
  constructor(message: string, code: string) {
    super(message);
    this.name = 'ElectronAPIError';
    this.code = code;
  }
}

/**
 * IPC handler wrapper
 */
function createIPCHandler(channel: string) {
  return async (...args: unknown[]) => {
    const response = await ipcRenderer.invoke(channel, ...args);
    if (!response.success) {
      throw new ElectronAPIError(response.error || 'Unknown error', 'IPC_ERROR');
    }
    return response.data;
  };
}

/**
 * API interface exposed to renderer process
 */
interface ElectronAPI {
  // Basic functions
  ping: () => Promise<string>;
  getVersion: () => Promise<string>;

  // File system operations
  scanDirectory: (rootPath: string) => Promise<any[]>;
  getDicomFiles: (dirPath: string) => Promise<string[]>;
  getCaseInfo: (casePath: string) => Promise<CaseInfo>; // ✅ 明确类型
  deleteDirectory: (
    casePath: string,
    onProgress?: (progress: DeleteProgress) => void // ✅ 明确类型
  ) => Promise<DeleteResult>; // ✅ 明确类型

  // DICOM operations
  readDicomFile: (filePath: string) => Promise<any>;
  sortDicomFiles: (files: any[]) => Promise<any[]>;
  calculateImagePosition: (imageOrientation: number[], imagePosition: number[]) => Promise<number>;
  readAndSort: (filePaths: string[]) => Promise<any[]>;

  // DICOM transcode operations
  transcodeDicomFiles: (filePaths: string[]) => Promise<{
    transcodedPaths: string[];
    stats: {
      total: number;
      transcoded: number;
      skipped: number;
      failed: number;
      elapsed: number;
    };
  }>;

  // Dialog operations
  selectDirectory: () => Promise<string | null>;
  getCurrentWorkDir: () => Promise<string | null>;
  setWorkDir: (path: string) => Promise<void>;
  selectDicomFile: () => Promise<{ filePath: string; fileName: string } | null>;

  // Local DICOM file operations (for Cornerstone3D rendering)
  readLocalDicomFile: (filePath: string) => Promise<{
    success: boolean;
    data?: ArrayBuffer;
    fileName?: string;
    fileSize?: number;
    error?: string;
  }>;
  readLocalDicomFiles: (filePaths: string[]) => Promise<{
    success: boolean;
    files: Array<{
      filePath: string;
      fileName: string;
      data: ArrayBuffer;
      fileSize: number;
    }>;
    error?: string;
  }>;

  // WADO URI file access (for Cornerstone3D)
  wadoReadFile: (filePath: string) => Promise<ArrayBuffer>;

  // Annotation operations (image-level - legacy)
  createAnnotation: (request: any) => Promise<any>;
  updateAnnotation: (id: string, updates: any) => Promise<any>;
  deleteAnnotation: (id: string) => Promise<void>;
  getAllAnnotations: () => Promise<any[]>;
  getAnnotationsByImage: (imagePath: string) => Promise<any[]>;
  deleteAnnotations: (ids: string[]) => Promise<void>;

  // Case annotation operations (case-level - Stage 3)
  createCaseAnnotation: (casePath: string, request: any) => Promise<any>;
  getCaseAnnotation: (casePath: string) => Promise<any>;
  getCaseAnnotationWithMeta: (casePath: string) => Promise<any>;
  updateCaseAnnotation: (casePath: string, updates: any) => Promise<any>;
  deleteCaseAnnotation: (casePath: string) => Promise<void>;
  scanCases: (rootPath: string) => Promise<any[]>;
  scanCasesWithOptions: (rootPath: string, options?: any) => Promise<any>;
  cancelScan: () => Promise<void>;
  searchCaseAnnotations: (query: any) => Promise<any[]>;
  batchUpdateCaseAnnotations: (casePaths: string[], updates: any) => Promise<void>;

  // Case export/import operations
  exportCaseAnnotation: (casePath: string) => Promise<string>;
  exportCasesJSON: (casePaths?: string[], query?: any) => Promise<string>;
  importCasesJSON: (jsonData: string, rootPath?: string) => Promise<{ imported: number; skipped: number }>;
  getCaseStats: (rootPath?: string) => Promise<any>;
  createBackup: (rootPath?: string) => Promise<string>;
  restoreBackup: (backupFile: string, rootPath?: string) => Promise<{ restored: number; skipped: number }>;

  // Config operations
  createConfig: (request: any) => Promise<any>;
  updateConfig: (id: string, updates: any) => Promise<any>;
  deleteConfig: (id: string) => Promise<void>;
  getAllConfigs: () => Promise<any[]>;
  setDefaultConfig: (id: string) => Promise<void>;
  resetConfigsToDefaults: () => Promise<void>;

  // Export/Import
  exportAnnotations: (format: string) => Promise<any>;
  importAnnotations: (data: any, format: string) => Promise<any>;
  getAnnotationStats: () => Promise<any>;

  // Utility functions
  generateId: () => string;

  // Log operations
  writeLog: (content: string) => Promise<void>;
  readTodayLog: () => Promise<string>;
  listLogFiles: () => Promise<string[]>;
  cleanOldLogs: (keepDays?: number) => Promise<number>;
  getLogDir: () => Promise<string>;
}

/**
 * Safely expose API to renderer process via contextBridge
 */
console.log('[Preload] Starting preload script initialization...');
console.log('[Preload] contextBridge available:', typeof contextBridge !== 'undefined');
console.log('[Preload] ipcRenderer available:', typeof ipcRenderer !== 'undefined');

try {
  contextBridge.exposeInMainWorld('electronAPI', {
    // Basic functions
    ping: createIPCHandler('ping'),
    getVersion: createIPCHandler('get-version'),

    // File system operations
    scanDirectory: createIPCHandler('filesystem:scanDirectory'),
    getDicomFiles: createIPCHandler('filesystem:getDicomFiles'),
    getCaseInfo: createIPCHandler('filesystem:getCaseInfo'),

    /**
     * 删除病例目录（支持进度回调）
     * @param casePath 病例目录路径
     * @param onProgress 进度回调函数（可选）
     * @returns 删除结果
     */
    deleteDirectory: async (casePath: string, onProgress?: (progress: any) => void) => {
      // 如果提供了进度回调，注册监听器
      let progressHandler: ((event: any, progress: any) => void) | null = null;

      if (onProgress) {
        progressHandler = (_event: any, progress: any) => {
          onProgress(progress);
        };
        ipcRenderer.on('filesystem:deleteProgress', progressHandler);
      }

      try {
        // 调用删除操作
        const response = await ipcRenderer.invoke('filesystem:deleteDirectory', casePath);

        // 清理进度监听器
        if (progressHandler) {
          ipcRenderer.removeListener('filesystem:deleteProgress', progressHandler);
        }

        if (!response.success) {
          throw new ElectronAPIError(response.error || 'Unknown error', 'IPC_ERROR');
        }

        return response.data;
      } catch (error) {
        // 确保在错误情况下也清理监听器
        if (progressHandler) {
          ipcRenderer.removeListener('filesystem:deleteProgress', progressHandler);
        }
        throw error;
      }
    },

    // DICOM operations
    readDicomFile: createIPCHandler('filesystem:readDicomFile'),
    sortDicomFiles: createIPCHandler('dicom:sortDicomFiles'),
    calculateImagePosition: createIPCHandler('dicom:calculateImagePosition'),
    readAndSort: createIPCHandler('dicom:readAndSort'),

    // DICOM transcode operations
    transcodeDicomFiles: createIPCHandler('dicom:transcode'),

    // Dialog operations
    selectDirectory: createIPCHandler('dialog:selectDirectory'),
    getCurrentWorkDir: createIPCHandler('workdir:getCurrent'),
    setWorkDir: createIPCHandler('workdir:set'),
    selectDicomFile: createIPCHandler('dialog:selectDicomFile'),

    // Local DICOM file operations (for Cornerstone3D rendering)
    readLocalDicomFile: (filePath: string) => ipcRenderer.invoke('dicom:read-local-file', filePath),
    readLocalDicomFiles: (filePaths: string[]) => ipcRenderer.invoke('dicom:read-local-files', filePaths),

    // WADO URI file access (for Cornerstone3D)
    wadoReadFile: createIPCHandler('wado:read-file'),

    // Annotation operations (image-level - legacy)
    createAnnotation: createIPCHandler('annotation:create'),
    updateAnnotation: createIPCHandler('annotation:update'),
    deleteAnnotation: createIPCHandler('annotation:delete'),
    getAllAnnotations: createIPCHandler('annotation:getAll'),
    getAnnotationsByImage: createIPCHandler('annotation:getByImage'),
    deleteAnnotations: createIPCHandler('annotation:deleteBatch'),

    // Case annotation operations (case-level - Stage 3)
    createCaseAnnotation: createIPCHandler('case:createAnnotation'),
    getCaseAnnotation: createIPCHandler('case:getAnnotation'),
    getCaseAnnotationWithMeta: createIPCHandler('case:getAnnotationWithMeta'),
    updateCaseAnnotation: createIPCHandler('case:updateAnnotation'),
    deleteCaseAnnotation: createIPCHandler('case:deleteAnnotation'),
    scanCases: createIPCHandler('case:scanCases'),
    scanCasesWithOptions: createIPCHandler('case:scanCasesWithOptions'),
    cancelScan: createIPCHandler('case:cancelScan'),
    searchCaseAnnotations: createIPCHandler('case:searchAnnotations'),
    batchUpdateCaseAnnotations: createIPCHandler('case:batchUpdate'),

    // Case export/import operations
    exportCaseAnnotation: createIPCHandler('case:exportCase'),
    exportCasesJSON: createIPCHandler('case:exportCases'),
    importCasesJSON: createIPCHandler('case:importCases'),
    getCaseStats: createIPCHandler('case:getStats'),
    createBackup: createIPCHandler('case:createBackup'),
    restoreBackup: createIPCHandler('case:restoreBackup'),

    // Config operations
    createConfig: createIPCHandler('config:create'),
    updateConfig: createIPCHandler('config:update'),
    deleteConfig: createIPCHandler('config:delete'),
    getAllConfigs: createIPCHandler('config:getAll'),
    setDefaultConfig: createIPCHandler('config:setDefault'),
    resetConfigsToDefaults: createIPCHandler('config:resetDefaults'),

    // Export/Import
    exportAnnotations: createIPCHandler('annotation:export'),
    importAnnotations: createIPCHandler('annotation:import'),
    getAnnotationStats: createIPCHandler('annotation:getStats'),

    // Utility functions
    generateId: () => `id-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,

    // Log operations
    writeLog: createIPCHandler('write-log'),
    readTodayLog: createIPCHandler('read-today-log'),
    listLogFiles: createIPCHandler('list-log-files'),
    cleanOldLogs: createIPCHandler('clean-old-logs'),
    getLogDir: createIPCHandler('get-log-dir')
  });

  console.log('[Preload] Successfully exposed electronAPI to global window');

  // Mark the API as ready for renderer process
  // Use globalThis directly instead of globalThis.window
  (globalThis as any).__ELECTRON_API_READY__ = true;

  // Dispatch an event to notify renderer process
  setTimeout(() => {
    const event = new CustomEvent('electronAPIReady');
    // Dispatch on window object if available, otherwise use globalThis
    if (typeof window !== 'undefined') {
      window.dispatchEvent(event);
      console.log('[Preload] Dispatched electronAPIReady event on window');
    } else {
      globalThis.dispatchEvent?.(event);
      console.log('[Preload] Dispatched electronAPIReady event on globalThis');
    }
  }, 0);
} catch (error) {
  console.error('[Preload] Failed to expose electronAPI:', error);
}

module.exports = {};
