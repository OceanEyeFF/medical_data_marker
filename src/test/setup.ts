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
    getCaseInfo: vi.fn().mockResolvedValue({
      path: '/test/CT/case_001',
      caseId: 'case_001',
      modalityType: 'CT',
      fileCount: 0,
      hasAnnotation: false,
      size: 0
    }),
    deleteDirectory: vi.fn().mockResolvedValue({
      success: true,
      deletedPath: '/test/CT/case_001',
      deletedCount: 0,
      duration: 0
    }),
    readDicomFile: vi.fn().mockResolvedValue({
      filePath: '/test/file.dcm',
      metadata: {},
      pixelData: null
    }),
    sortDicomFiles: vi.fn().mockResolvedValue([]),
    calculateImagePosition: vi.fn().mockResolvedValue(0),
    readAndSort: vi.fn().mockResolvedValue([]),
    transcodeDicomFiles: vi.fn().mockResolvedValue({
      transcodedPaths: [],
      stats: { total: 0, transcoded: 0, skipped: 0, failed: 0, elapsed: 0 }
    }),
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
    wadoReadFile: vi.fn().mockResolvedValue(new ArrayBuffer(1024)),
    createAnnotation: vi.fn().mockResolvedValue({}),
    updateAnnotation: vi.fn().mockResolvedValue({}),
    deleteAnnotation: vi.fn().mockResolvedValue(undefined),
    getAllAnnotations: vi.fn().mockResolvedValue([]),
    getAnnotationsByImage: vi.fn().mockResolvedValue([]),
    deleteAnnotations: vi.fn().mockResolvedValue(undefined),
    createCaseAnnotation: vi.fn().mockResolvedValue({}),
    getCaseAnnotation: vi.fn().mockResolvedValue(null),
    updateCaseAnnotation: vi.fn().mockResolvedValue({}),
    deleteCaseAnnotation: vi.fn().mockResolvedValue(undefined),
    scanCases: vi.fn().mockResolvedValue([]),
    scanCasesWithOptions: vi.fn().mockResolvedValue({ cases: [], total: 0, page: 1, pageSize: 20, hasMore: false, scanTime: 0 }),
    cancelScan: vi.fn().mockResolvedValue(undefined),
    searchCaseAnnotations: vi.fn().mockResolvedValue([]),
    batchUpdateCaseAnnotations: vi.fn().mockResolvedValue(undefined),
    createConfig: vi.fn().mockResolvedValue({}),
    updateConfig: vi.fn().mockResolvedValue({}),
    deleteConfig: vi.fn().mockResolvedValue(undefined),
    getAllConfigs: vi.fn().mockResolvedValue([]),
    setDefaultConfig: vi.fn().mockResolvedValue(undefined),
    resetConfigsToDefaults: vi.fn().mockResolvedValue(undefined),
    exportAnnotations: vi.fn().mockResolvedValue({}),
    importAnnotations: vi.fn().mockResolvedValue({}),
    getAnnotationStats: vi.fn().mockResolvedValue({}),
    generateId: vi.fn().mockReturnValue('test-id-123'),
    // Log 相关 API
    writeLog: vi.fn().mockResolvedValue(undefined),
    readTodayLog: vi.fn().mockResolvedValue(''),
    listLogFiles: vi.fn().mockResolvedValue([]),
    cleanOldLogs: vi.fn().mockResolvedValue(0),
    getLogDir: vi.fn().mockResolvedValue('/tmp/logs')
  };
});
