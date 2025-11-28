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
    readDicomFile: vi.fn().mockResolvedValue({
      filePath: '/test/file.dcm',
      metadata: {},
      pixelData: null
    }),
    generateId: vi.fn().mockReturnValue('test-id-123')
  };
});
