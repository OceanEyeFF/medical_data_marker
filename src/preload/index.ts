import { contextBridge, ipcRenderer } from 'electron';

/**
 * IPC communication error class
 */
export class ElectronAPIError extends Error {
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
export interface ElectronAPI {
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

  // Utility functions
  generateId: () => `id-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
} as ElectronAPI);

// Declare global type
declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
