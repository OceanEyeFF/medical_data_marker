const electron = require('electron');
const contextBridge = electron.contextBridge;
const ipcRenderer = electron.ipcRenderer;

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

  // DICOM operations
  readDicomFile: (filePath: string) => Promise<any>;
  sortDicomFiles: (files: any[]) => Promise<any[]>;
  calculateImagePosition: (imageOrientation: number[], imagePosition: number[]) => Promise<number>;
  readAndSort: (filePaths: string[]) => Promise<any[]>;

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

  // Utility functions
  generateId: () => string;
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

    // DICOM operations
    readDicomFile: createIPCHandler('filesystem:readDicomFile'),
    sortDicomFiles: createIPCHandler('dicom:sortDicomFiles'),
    calculateImagePosition: createIPCHandler('dicom:calculateImagePosition'),
    readAndSort: createIPCHandler('dicom:readAndSort'),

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

    // Utility functions
    generateId: () => `id-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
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
