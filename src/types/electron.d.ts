// Electron h@{‹šI
export {};

declare global {
  interface Window {
    electronAPI: {
      ping: () => Promise<string>;
      getVersion: () => Promise<string>;
      scanDirectory: (directoryPath: string) => Promise<{
        path: string;
        files: string[];
        directories: string[];
      }>;
      readDicomFile: (filePath: string) => Promise<{
        filePath: string;
        metadata: any;
        pixelData: any;
      }>;
      generateId: () => string;
    };
  }
}
