/**
 * 病例统计信息展示面板
 * 显示病例标注的各类统计信息
 */

import React, { useState, useEffect } from 'react';
import { useCaseStore } from '../stores/caseStore';
// 图标组件
const Icon = ({ name, className }: { name: string; className?: string }) => {
  const icons: { [key: string]: string } = {
    chart: '📊',
    document: '📄',
    calendar: '📅',
    user: '👥',
    warning: '⚠️',
  };
  return <span className={className}>{icons[name] || '📄'}</span>;
};

interface CaseStatsPanelProps {
  rootPath?: string;
  className?: string;
}

interface StatsData {
  totalCases: number;
  annotatedCases: number;
  annotationRate: number;
  byModality: { [key: string]: { total: number; annotated: number } };
  byFindings: Array<{ keyword: string; count: number }>;
  byDiagnosis: Array<{ keyword: string; count: number }>;
  timeRange: {
    earliest: Date | null;
    latest: Date | null;
  };
  byAnnotator: Array<{ annotator: string; count: number }>;
}

const CaseStatsPanel: React.FC<CaseStatsPanelProps> = ({
  rootPath,
  className = ''
}) => {
  const { getCaseStats, isLoading, error } = useCaseStore();
  const [stats, setStats] = useState<StatsData | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'modality' | 'keywords' | 'annotators'>('overview');

  useEffect(() => {
    loadStats();
  }, [rootPath]);

  const loadStats = async () => {
    try {
      const data = await getCaseStats(rootPath);
      setStats(data);
    } catch (err) {
      console.error('加载统计信息失败:', err);
    }
  };

  if (isLoading) {
    return (
      <div className={`bg-white rounded-lg shadow p-6 ${className}`}>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`bg-white rounded-lg shadow p-6 ${className}`}>
        <div className="flex items-center justify-center h-64 text-red-600">
          <Icon name="warning" className="mr-2 text-2xl" />
          <span>加载统计信息失败: {error}</span>
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className={`bg-white rounded-lg shadow p-6 ${className}`}>
        <div className="flex items-center justify-center h-64 text-gray-500">
          暂无统计信息
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-lg shadow ${className}`}>
      {/* 标题栏 */}
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center">
          <Icon name="chart" className="text-blue-600 mr-2 text-xl" />
          <h2 className="text-lg font-semibold text-gray-900">病例统计信息</h2>
        </div>
      </div>

      {/* 标签导航 */}
      <div className="border-b border-gray-200">
        <nav className="flex space-x-8 px-6" aria-label="Tabs">
          <button
            onClick={() => setActiveTab('overview')}
            className={`${
              activeTab === 'overview'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
          >
            总览
          </button>
          <button
            onClick={() => setActiveTab('modality')}
            className={`${
              activeTab === 'modality'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
          >
            按模态
          </button>
          <button
            onClick={() => setActiveTab('keywords')}
            className={`${
              activeTab === 'keywords'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
          >
            关键词
          </button>
          <button
            onClick={() => setActiveTab('annotators')}
            className={`${
              activeTab === 'annotators'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
          >
            标注者
          </button>
        </nav>
      </div>

      {/* 内容区域 */}
      <div className="p-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* 基本统计 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-blue-50 rounded-lg p-4">
                <div className="flex items-center">
                  <Icon name="document" className="text-blue-600 text-2xl" />
                  <div className="ml-4">
                    <p className="text-sm font-medium text-blue-600">总病例数</p>
                    <p className="text-2xl font-semibold text-blue-900">{stats.totalCases}</p>
                  </div>
                </div>
              </div>

              <div className="bg-green-50 rounded-lg p-4">
                <div className="flex items-center">
                  <Icon name="document" className="text-green-600 text-2xl" />
                  <div className="ml-4">
                    <p className="text-sm font-medium text-green-600">已标注病例</p>
                    <p className="text-2xl font-semibold text-green-900">{stats.annotatedCases}</p>
                  </div>
                </div>
              </div>

              <div className="bg-purple-50 rounded-lg p-4">
                <div className="flex items-center">
                  <Icon name="chart" className="text-purple-600 text-2xl" />
                  <div className="ml-4">
                    <p className="text-sm font-medium text-purple-600">标注率</p>
                    <p className="text-2xl font-semibold text-purple-900">
                      {(stats.annotationRate * 100).toFixed(1)}%
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* 时间范围 */}
            {stats.timeRange.earliest && stats.timeRange.latest && (
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center">
                  <Icon name="calendar" className="text-gray-600 mr-2 text-xl" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">时间范围</p>
                    <p className="text-sm text-gray-600">
                      {stats.timeRange.earliest.toLocaleDateString()} - {stats.timeRange.latest.toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'modality' && (
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">按模态统计</h3>
            <div className="space-y-3">
              {Object.entries(stats.byModality).map(([modality, data]) => (
                <div key={modality} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">{modality}</p>
                    <p className="text-sm text-gray-600">
                      已标注 {data.annotated} / 总计 {data.total}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-semibold text-gray-900">
                      {data.total > 0 ? ((data.annotated / data.total) * 100).toFixed(1) : 0}%
                    </p>
                    <div className="w-24 bg-gray-200 rounded-full h-2 mt-1">
                      <div
                        className="bg-blue-600 h-2 rounded-full"
                        style={{ width: `${data.total > 0 ? (data.annotated / data.total) * 100 : 0}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'keywords' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">征象关键词</h3>
              <div className="space-y-2">
                {stats.byFindings.map((item, index) => (
                  <div key={item.keyword} className="flex items-center justify-between">
                    <div className="flex items-center">
                      <span className="w-6 h-6 bg-blue-100 text-blue-800 text-xs font-medium rounded-full flex items-center justify-center mr-3">
                        {index + 1}
                      </span>
                      <span className="text-gray-900">{item.keyword}</span>
                    </div>
                    <span className="text-sm font-medium text-gray-600">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">诊断关键词</h3>
              <div className="space-y-2">
                {stats.byDiagnosis.map((item, index) => (
                  <div key={item.keyword} className="flex items-center justify-between">
                    <div className="flex items-center">
                      <span className="w-6 h-6 bg-green-100 text-green-800 text-xs font-medium rounded-full flex items-center justify-center mr-3">
                        {index + 1}
                      </span>
                      <span className="text-gray-900">{item.keyword}</span>
                    </div>
                    <span className="text-sm font-medium text-gray-600">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'annotators' && (
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">标注者统计</h3>
            <div className="space-y-3">
              {stats.byAnnotator.map((item, index) => (
                <div key={item.annotator} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center">
                    <Icon name="user" className="text-gray-600 mr-2 text-xl" />
                    <span className="font-medium text-gray-900">{item.annotator}</span>
                  </div>
                  <span className="text-lg font-semibold text-gray-900">{item.count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CaseStatsPanel;
