// Global type declarations for Electron API
declare global {
  interface Window {
    electronAPI: {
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
    };
  }
}

export {};
