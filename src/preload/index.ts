import { contextBridge, ipcRenderer } from 'electron';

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
      throw new ElectronAPIError(
        response.error?.message || 'Unknown error',
        response.error?.code || 'UNKNOWN_ERROR'
      );
    }
    return response.data;
  };
}

/**
 * API interface exposed to renderer process
 */
export interface ElectronAPI {
  // Basic functions
  ping: () => Promise<string>;
  getVersion: () => Promise<string>;

  // File system operations
  scanDirectory: (directoryPath: string) => Promise<{
    path: string;
    files: string[];
    directories: string[];
  }>;

  // DICOM file operations
  readDicomFile: (filePath: string) => Promise<{
    filePath: string;
    metadata: unknown;
    pixelData: unknown;
  }>;

  // Utility functions
  generateId: () => string;
}

/**
 * Safely expose API to renderer process via contextBridge
 */
contextBridge.exposeInMainWorld('electronAPI', {
  // Basic functions
  ping: createIPCHandler('ping'),
  getVersion: createIPCHandler('get-version'),

  // File system operations
  scanDirectory: createIPCHandler('scan-directory'),

  // DICOM file operations
  readDicomFile: createIPCHandler('read-dicom-file'),

  // Utility functions
  generateId: () => `id-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
} as ElectronAPI);

// Declare global type
declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
