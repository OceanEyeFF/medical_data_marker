// Global type declarations for Electron API
import type { DeleteProgress, DeleteResult, CaseInfo } from './fileSystem';

declare global {
  interface Window {
    __cornerstoneInitPromise?: Promise<void> | null;
    electronAPI: {
      // Basic functions
      ping: () => Promise<string>;
      getVersion: () => Promise<string>;

      // File system operations
      scanDirectory: (rootPath: string) => Promise<any[]>;
      getDicomFiles: (dirPath: string) => Promise<string[]>;
      getCaseInfo: (casePath: string) => Promise<CaseInfo>;
      deleteDirectory: (
        casePath: string,
        onProgress?: (progress: DeleteProgress) => void
      ) => Promise<DeleteResult>;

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

      // WADO URI file access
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
      updateCaseAnnotation: (casePath: string, updates: any) => Promise<any>;
      deleteCaseAnnotation: (casePath: string) => Promise<void>;
      scanCases: (rootPath: string) => Promise<any[]>;
      scanCasesWithOptions: (rootPath: string, options?: any) => Promise<any>;
      cancelScan: () => Promise<void>;
      searchCaseAnnotations: (query: any) => Promise<any[]>;
      batchUpdateCaseAnnotations: (casePaths: string[], updates: any) => Promise<void>;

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
    };
  }
}

export {};
