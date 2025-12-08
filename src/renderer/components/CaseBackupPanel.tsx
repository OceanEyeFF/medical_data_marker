/**
 * 病例备份与恢复面板
 * 提供数据备份、恢复和导入导出功能
 */

import React, { useState } from 'react';
import { useCaseStore } from '../stores/caseStore';
// 图标组件
const Icon = ({ name, className }: { name: string; className?: string }) => {
  const icons: { [key: string]: string } = {
    upload: '☁️',
    download: '📥',
    export: '📤',
    import: '📥',
    warning: '⚠️',
    success: '✅',
  };
  return <span className={className}>{icons[name] || '📄'}</span>;
};

interface CaseBackupPanelProps {
  rootPath?: string;
  className?: string;
}

const CaseBackupPanel: React.FC<CaseBackupPanelProps> = ({
  rootPath,
  className = ''
}) => {
  const { createBackup, restoreBackup, exportCasesJSON, importCasesJSON, isLoading, error } = useCaseStore();
  const [operationResult, setOperationResult] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const showResult = (type: 'success' | 'error', message: string) => {
    setOperationResult({ type, message });
    setTimeout(() => setOperationResult(null), 5000);
  };

  const handleCreateBackup = async () => {
    try {
      const backupFile = await createBackup(rootPath);
      showResult('success', `备份创建成功: ${backupFile}`);
    } catch (err) {
      showResult('error', `创建备份失败: ${err instanceof Error ? err.message : '未知错误'}`);
    }
  };

  const handleRestoreBackup = async () => {
    const backupFile = prompt('请输入备份文件路径:');
    if (!backupFile) return;

    try {
      const result = await restoreBackup(backupFile, rootPath);
      showResult('success', `恢复完成: 成功 ${result.restored} 个, 跳过 ${result.skipped} 个`);
    } catch (err) {
      showResult('error', `恢复失败: ${err instanceof Error ? err.message : '未知错误'}`);
    }
  };

  const handleExportCases = async () => {
    try {
      const jsonData = await exportCasesJSON(undefined, undefined);
      const blob = new Blob([jsonData], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cases-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showResult('success', '病例数据导出成功');
    } catch (err) {
      showResult('error', `导出失败: ${err instanceof Error ? err.message : '未知错误'}`);
    }
  };

  const handleImportCases = async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        const text = await file.text();
        const result = await importCasesJSON(text, rootPath);
        showResult('success', `导入完成: 成功 ${result.imported} 个, 跳过 ${result.skipped} 个`);
      } catch (err) {
        showResult('error', `导入失败: ${err instanceof Error ? err.message : '未知错误'}`);
      }
    };
    input.click();
  };

  return (
    <div className={`bg-white rounded-lg shadow ${className}`}>
      {/* 标题栏 */}
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center">
          <Icon name="upload" className="text-blue-600 mr-2 text-xl" />
          <h2 className="text-lg font-semibold text-gray-900">数据备份与恢复</h2>
        </div>
      </div>

      {/* 结果提示 */}
      {operationResult && (
        <div
          className={`mx-6 mt-4 p-4 rounded-lg ${
            operationResult.type === 'success'
              ? 'bg-green-50 border border-green-200'
              : 'bg-red-50 border border-red-200'
          }`}
        >
          <div className="flex items-center">
            <Icon name={operationResult.type === 'success' ? 'success' : 'warning'} className="mr-2 text-lg" />
            <span
              className={`text-sm ${
                operationResult.type === 'success' ? 'text-green-800' : 'text-red-800'
              }`}
            >
              {operationResult.message}
            </span>
          </div>
        </div>
      )}

      {/* 操作区域 */}
      <div className="p-6 space-y-6">
        {/* 备份操作 */}
        <div>
          <h3 className="text-md font-medium text-gray-900 mb-3">创建备份</h3>
          <p className="text-sm text-gray-600 mb-4">
            创建包含所有病例标注数据的备份文件，保存到本地系统
          </p>
          <button
            onClick={handleCreateBackup}
            disabled={isLoading}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Icon name="upload" className="mr-2" />
            创建备份
          </button>
        </div>

        {/* 恢复操作 */}
        <div>
          <h3 className="text-md font-medium text-gray-900 mb-3">恢复备份</h3>
          <p className="text-sm text-gray-600 mb-4">
            从备份文件恢复病例标注数据
          </p>
          <button
            onClick={handleRestoreBackup}
            disabled={isLoading}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Icon name="download" className="mr-2" />
            恢复备份
          </button>
        </div>

        {/* 导出操作 */}
        <div>
          <h3 className="text-md font-medium text-gray-900 mb-3">导出数据</h3>
          <p className="text-sm text-gray-600 mb-4">
            将所有病例标注数据导出为JSON文件
          </p>
          <button
            onClick={handleExportCases}
            disabled={isLoading}
            className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Icon name="export" className="mr-2" />
            导出JSON
          </button>
        </div>

        {/* 导入操作 */}
        <div>
          <h3 className="text-md font-medium text-gray-900 mb-3">导入数据</h3>
          <p className="text-sm text-gray-600 mb-4">
            从JSON文件导入病例标注数据
          </p>
          <button
            onClick={handleImportCases}
            disabled={isLoading}
            className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Icon name="import" className="mr-2" />
            导入JSON
          </button>
        </div>
      </div>

      {/* 底部说明 */}
      <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 rounded-b-lg">
        <p className="text-xs text-gray-500">
          提示: 备份文件将保存在用户目录下的 .medical-data-marker/backups/ 文件夹中
        </p>
      </div>
    </div>
  );
};

export default CaseBackupPanel;
