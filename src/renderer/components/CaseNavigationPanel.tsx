/**
 * 病例导航和扫描面板
 * 提供优化的病例列表展示、过滤、搜索和排序功能
 */

import React, { useState, useEffect, useCallback } from 'react';
import type { CaseInfo, CaseScanResult } from '../../types/textAnnotation';

interface CaseNavigationPanelProps {
  rootPath?: string;
  className?: string;
}

const CaseNavigationPanel: React.FC<CaseNavigationPanelProps> = ({
  rootPath,
  className = ''
}) => {
  // 状态管理
  const [cases, setCases] = useState<CaseInfo[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanProgress, setScanProgress] = useState(0);
  const [lastScanTime, setLastScanTime] = useState<Date | null>(null);

  // 过滤和排序状态
  const [filters, setFilters] = useState({
    modality: '',
    hasAnnotation: '',
    dateFrom: '',
    dateTo: '',
  });
  const [sortField, setSortField] = useState<'id' | 'modality' | 'imageCount' | 'lastModified'>('id');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [searchQuery, setSearchQuery] = useState('');

  // 分页状态
  const [pagination, setPagination] = useState({
    currentPage: 1,
    pageSize: 20,
    total: 0,
  });

  /**
   * 执行扫描
   */
  const handleScan = useCallback(async () => {
    if (!rootPath) {
      setError('请先设置数据根目录');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setScanProgress(0);

      const options = {
        filters: {
          modality: filters.modality || undefined,
          hasAnnotation: filters.hasAnnotation === 'true' ? true : filters.hasAnnotation === 'false' ? false : undefined,
          dateFrom: filters.dateFrom ? new Date(filters.dateFrom) : undefined,
          dateTo: filters.dateTo ? new Date(filters.dateTo) : undefined,
        },
        sortBy: sortField,
        sortOrder,
        searchQuery,
        pagination: {
          page: pagination.currentPage,
          pageSize: pagination.pageSize,
        },
        useCache: true,
        onProgress: (progress: number) => {
          setScanProgress(progress);
        },
      };

      const result: CaseScanResult = await (window as any).electronAPI.scanCasesWithOptions(rootPath, options);

      setCases(result.cases);
      setPagination(prev => ({
        ...prev,
        total: result.total,
      }));
      setLastScanTime(new Date());

      if (result.cases.length > 0) {
        setSelectedCaseId(result.cases[0].id);
      }
    } catch (err) {
      console.error('扫描病例失败:', err);
      setError(err instanceof Error ? err.message : '扫描病例失败');
    } finally {
      setLoading(false);
      setScanProgress(0);
    }
  }, [rootPath, filters, sortField, sortOrder, searchQuery, pagination.currentPage, pagination.pageSize]);

  /**
   * 取消扫描
   */
  const handleCancelScan = useCallback(async () => {
    try {
      await (window as any).electronAPI.cancelScan();
      setLoading(false);
      setScanProgress(0);
    } catch (err) {
      console.error('取消扫描失败:', err);
    }
  }, []);

  /**
   * 切换排序
   */
  const handleSortChange = (field: typeof sortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  /**
   * 重置过滤器
   */
  const handleResetFilters = () => {
    setFilters({
      modality: '',
      hasAnnotation: '',
      dateFrom: '',
      dateTo: '',
    });
    setSearchQuery('');
    setSortField('id');
    setSortOrder('asc');
    setPagination(prev => ({ ...prev, currentPage: 1 }));
  };

  /**
   * 切换页面
   */
  const handlePageChange = (page: number) => {
    setPagination(prev => ({ ...prev, currentPage: page }));
  };

  // 初始化时自动扫描
  useEffect(() => {
    if (rootPath) {
      handleScan();
    }
  }, [rootPath, handleScan]);

  // 当过滤条件改变时重新扫描
  useEffect(() => {
    if (rootPath) {
      const timeoutId = setTimeout(() => {
        handleScan();
      }, 500); // 防抖

      return () => clearTimeout(timeoutId);
    }
    return undefined;
  }, [rootPath, filters, sortField, sortOrder, searchQuery, pagination.currentPage, handleScan]);

  return (
    <div className={`bg-white rounded-lg shadow ${className}`}>
      {/* 标题栏 */}
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">病例导航</h2>
          <div className="flex items-center space-x-2">
            {loading && (
              <button
                onClick={handleCancelScan}
                className="px-3 py-1 text-sm text-red-600 hover:text-red-700"
              >
                取消
              </button>
            )}
            <button
              onClick={handleScan}
              disabled={loading || !rootPath}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? '扫描中...' : '重新扫描'}
            </button>
          </div>
        </div>

        {/* 扫描进度 */}
        {loading && scanProgress > 0 && (
          <div className="mt-3">
            <div className="flex items-center justify-between text-sm text-gray-600 mb-1">
              <span>扫描进度</span>
              <span>{scanProgress}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${scanProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* 最后扫描时间 */}
        {lastScanTime && !loading && (
          <div className="mt-2 text-xs text-gray-500">
            最后扫描: {lastScanTime.toLocaleString()}
          </div>
        )}
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 rounded-md">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {/* 过滤器栏 */}
      <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {/* 模态过滤 */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              模态类型
            </label>
            <select
              value={filters.modality}
              onChange={(e) => setFilters(prev => ({ ...prev, modality: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">全部</option>
              <option value="CT">CT</option>
              <option value="MR">MR</option>
              <option value="CR">CR</option>
              <option value="DX">DX</option>
            </select>
          </div>

          {/* 标注状态过滤 */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              标注状态
            </label>
            <select
              value={filters.hasAnnotation}
              onChange={(e) => setFilters(prev => ({ ...prev, hasAnnotation: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">全部</option>
              <option value="true">已标注</option>
              <option value="false">未标注</option>
            </select>
          </div>

          {/* 开始日期 */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              开始日期
            </label>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => setFilters(prev => ({ ...prev, dateFrom: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* 结束日期 */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              结束日期
            </label>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) => setFilters(prev => ({ ...prev, dateTo: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* 搜索框 */}
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-gray-700 mb-1">
              搜索
            </label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索病例ID、模态或路径..."
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* 重置按钮 */}
        <div className="mt-3 flex items-center justify-between">
          <button
            onClick={handleResetFilters}
            className="px-3 py-1 text-sm text-gray-600 hover:text-gray-800"
          >
            重置过滤器
          </button>

          {/* 排序按钮 */}
          <div className="flex items-center space-x-2">
            <span className="text-xs text-gray-600">排序:</span>
            <button
              onClick={() => handleSortChange('id')}
              className={`px-2 py-1 text-xs rounded ${
                sortField === 'id'
                  ? 'bg-blue-100 text-blue-700'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              ID {sortField === 'id' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
            <button
              onClick={() => handleSortChange('modality')}
              className={`px-2 py-1 text-xs rounded ${
                sortField === 'modality'
                  ? 'bg-blue-100 text-blue-700'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              模态 {sortField === 'modality' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
            <button
              onClick={() => handleSortChange('imageCount')}
              className={`px-2 py-1 text-xs rounded ${
                sortField === 'imageCount'
                  ? 'bg-blue-100 text-blue-700'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              图像数 {sortField === 'imageCount' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
            <button
              onClick={() => handleSortChange('lastModified')}
              className={`px-2 py-1 text-xs rounded ${
                sortField === 'lastModified'
                  ? 'bg-blue-100 text-blue-700'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              修改时间 {sortField === 'lastModified' && (sortOrder === 'asc' ? '↑' : '↓')}
            </button>
          </div>
        </div>
      </div>

      {/* 病例列表 */}
      <div className="flex-1 overflow-y-auto" style={{ maxHeight: '500px' }}>
        {loading && cases.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-gray-500">扫描中...</div>
          </div>
        ) : cases.length === 0 ? (
          <div className="flex items-center justify-center py-12 text-gray-500">
            暂无病例数据
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {cases.map((caseItem) => (
              <div
                key={caseItem.id}
                onClick={() => setSelectedCaseId(caseItem.id)}
                className={`px-6 py-4 cursor-pointer hover:bg-gray-50 ${
                  selectedCaseId === caseItem.id ? 'bg-blue-50 border-l-4 border-blue-500' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3">
                      <h3 className="text-sm font-medium text-gray-900">
                        {caseItem.id}
                      </h3>
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                        {caseItem.modality}
                      </span>
                      {caseItem.hasAnnotation && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                          ✓ 已标注
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center space-x-4 text-xs text-gray-500">
                      <span>图像数: {caseItem.imageCount}</span>
                      <span>路径: {caseItem.path}</span>
                      <span>修改时间: {caseItem.lastModified.toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-gray-500">
                      {caseItem.hasAnnotation ? '✓' : '○'}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 分页栏 */}
      {pagination.total > pagination.pageSize && (
        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-700">
              共 {pagination.total} 个病例，显示第 {pagination.currentPage} 页
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => handlePageChange(pagination.currentPage - 1)}
                disabled={pagination.currentPage <= 1}
                className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                上一页
              </button>
              <span className="px-3 py-1 text-sm">
                {pagination.currentPage} / {Math.ceil(pagination.total / pagination.pageSize)}
              </span>
              <button
                onClick={() => handlePageChange(pagination.currentPage + 1)}
                disabled={pagination.currentPage >= Math.ceil(pagination.total / pagination.pageSize)}
                className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                下一页
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CaseNavigationPanel;
