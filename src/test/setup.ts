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
    generateId: vi.fn().mockReturnValue('test-id-123')
  };
});
