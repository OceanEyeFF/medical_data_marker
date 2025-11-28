/**
 * ”(øs{‹šI
 */

/**
 * IPCÍ”<
 */
export interface IPCResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

/**
 * ”(Mn¥ã
 */
export interface AppConfig {
  version: string;
  environment: 'development' | 'production';
}

/**
 * ”(ï{‹
 */
export interface AppError {
  code: string;
  message: string;
  stack?: string;
}

/**
 * îUáo¥ã
 */
export interface DirectoryInfo {
  path: string;
  files: string[];
  directories: string[];
}

/**
 * DICOM‡öáo¥ã
 */
export interface DicomFileInfo {
  filePath: string;
  metadata: any;
  pixelData: any;
}
