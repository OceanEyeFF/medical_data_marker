import { beforeAll, vi } from 'vitest';

// Mock window.electronAPI
beforeAll(() => {
  window.electronAPI = {
    ping: vi.fn().mockResolvedValue('pong'),
    getVersion: vi.fn().mockResolvedValue('1.0.0'),
    scanDirectory: vi.fn().mockResolvedValue({
      path: '/test',
      files: [],
      directories: []
    }),
    getDicomFiles: vi.fn().mockResolvedValue([]),
    readDicomFile: vi.fn().mockResolvedValue({
      filePath: '/test/file.dcm',
      metadata: {},
      pixelData: null
    }),
    sortDicomFiles: vi.fn().mockResolvedValue([]),
    calculateImagePosition: vi.fn().mockResolvedValue(0),
    readAndSort: vi.fn().mockResolvedValue([]),
    selectDirectory: vi.fn().mockResolvedValue(null),
    getCurrentWorkDir: vi.fn().mockResolvedValue(null),
    setWorkDir: vi.fn().mockResolvedValue(undefined),
    readLocalDicomFile: vi.fn().mockResolvedValue({
      success: true,
      data: new ArrayBuffer(1024),
      fileName: 'test.dcm',
      fileSize: 1024
    }),
    readLocalDicomFiles: vi.fn().mockResolvedValue({
      success: true,
      files: []
    }),
    selectDicomFile: vi.fn().mockResolvedValue({
      filePath: '/test/file.dcm',
      fileName: 'file.dcm'
    }),
    generateId: vi.fn().mockReturnValue('test-id-123')
  };
});
