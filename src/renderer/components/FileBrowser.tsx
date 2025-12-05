/**
 * 文件浏览器组件
 * 用于浏览和选择DICOM目录结构
 */

import React, { useState } from 'react';
import { useDicomStore, ModalityDirectory } from '../stores/dicomStore';
import { useElectronAPI } from '../hooks/useElectronAPI';

interface FileBrowserProps {
  workDir: string | null;
  onSelectDirectory: (modality: ModalityDirectory, dirId: string) => void;
  onSelectWorkDir?: () => void;
  manualPathMode?: boolean;
  setManualPathMode?: (enabled: boolean) => void;
  manualPath?: string;
  setManualPath?: (path: string) => void;
}

function FileBrowser({
  workDir,
  onSelectDirectory,
  onSelectWorkDir,
  manualPathMode = false,
  setManualPathMode,
  manualPath = '',
  setManualPath
}: FileBrowserProps) {
  const {
    modalityDirectories,
    loading,
    error,
    setModalityDirectories,
    setSelectedModality,
    setLoading,
    setError
  } = useDicomStore();

  const [selectedModalityIndex, setSelectedModalityIndex] = useState<number | null>(null);
  const isElectronReady = useElectronAPI();

  const handleScanDirectory = async () => {
    if (!workDir) {
      setError('请先选择工作目录');
      return;
    }

    // Wait for Electron API to be ready if not already
    if (!isElectronReady) {
      setError('正在等待Electron环境初始化，请稍候...');
      return;
    }

    // Double check window.electronAPI exists
    if (!window.electronAPI) {
      setError('Electron API未正确加载，请检查preload脚本');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await window.electronAPI.scanDirectory(workDir);
      setModalityDirectories(result);
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : String(error));
      console.error('扫描失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDir = (modality: ModalityDirectory, dirId: string, index: number) => {
    setSelectedModalityIndex(index);
    setSelectedModality(modality);
    onSelectDirectory(modality, dirId);
  };

  return (
    <div className="file-browser w-80 bg-white border-r border-gray-200 flex flex-col">
      {/* 工作目录设置区域 */}
      <div className="workdir-header p-4 border-b border-gray-200 bg-gray-50">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-sm font-semibold text-gray-700">工作目录</span>

          {/* 手动输入模式切换按钮 */}
          <button
            className={`text-xs px-2 py-1 rounded-md transition-colors duration-200 focus:outline-none focus:ring-2 ${
              manualPathMode
                ? 'bg-orange-500 text-white hover:bg-orange-600 focus:ring-orange-500'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300 focus:ring-gray-400'
            }`}
            onClick={() => setManualPathMode?.(!manualPathMode)}
            title="切换到手动输入模式"
          >
            {manualPathMode ? '对话框' : '手动输入'}
          </button>

          <button
            className="text-xs px-3 py-1 bg-blue-500 text-white rounded-md
                       hover:bg-blue-600 transition-colors duration-200
                       focus:outline-none focus:ring-2 focus:ring-blue-500"
            onClick={onSelectWorkDir}
          >
            {manualPathMode ? '确认' : '选择'}
          </button>
        </div>

        {/* 手动输入模式 */}
        {manualPathMode && (
          <div className="mb-2">
            <input
              type="text"
              value={manualPath}
              onChange={(e) => setManualPath?.(e.target.value)}
              placeholder="请输入目录路径，例如: /home/user/DICOM"
              className="w-full text-xs p-2 border border-gray-300 rounded
                         focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="text-xs text-gray-500 mt-1">
              提示: 可以从文件管理器复制路径粘贴到这里
            </div>
          </div>
        )}

        {workDir ? (
          <div
            className="text-xs text-gray-800 break-all bg-white p-2 rounded
                       border border-gray-200"
            title={workDir}
          >
            <span className="mr-1">📁</span>
            {workDir}
          </div>
        ) : (
          <div className="text-xs text-gray-400 italic">
            未设置目录
          </div>
        )}
      </div>

      {/* 浏览器头部 */}
      <div className="browser-header p-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold mb-3">文件浏览器</h2>
        <button
          onClick={handleScanDirectory}
          disabled={loading || !workDir}
          className={`w-full px-4 py-2 rounded-lg font-medium transition-colors ${
            loading || !workDir
              ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
              : 'bg-blue-500 text-white hover:bg-blue-600'
          }`}
        >
          {loading ? '扫描中...' : '扫描目录'}
        </button>
      </div>

      {error && (
        <div className="error-message mx-4 mt-4 p-3 bg-red-100 border border-red-300 rounded-lg text-red-700 text-sm">
          {error}
        </div>
      )}

      <div className="modality-list flex-1 overflow-y-auto p-4">
        {!workDir ? (
          <div className="text-center text-gray-400 mt-8">
            <div className="text-4xl mb-4">📂</div>
            <p className="text-sm mb-4">请先设置工作目录</p>
            <button
              className="px-4 py-2 bg-blue-500 text-white rounded-md
                         hover:bg-blue-600 transition-colors duration-200
                         focus:outline-none focus:ring-2 focus:ring-blue-500"
              onClick={onSelectWorkDir}
            >
              选择目录
            </button>
          </div>
        ) : modalityDirectories.length === 0 && !loading ? (
          <div className="text-center text-gray-500 mt-8">
            请点击"扫描目录"开始扫描
          </div>
        ) : (
          modalityDirectories.map((modality, index) => (
            <ModalityItem
              key={modality.modalityType}
              modality={modality}
              isSelected={selectedModalityIndex === index}
              onSelectDir={(dirId) => handleSelectDir(modality, dirId, index)}
            />
          ))
        )}
      </div>
    </div>
  );
}

interface ModalityItemProps {
  modality: ModalityDirectory;
  isSelected: boolean;
  onSelectDir: (dirId: string) => void;
}

function ModalityItem({ modality, isSelected, onSelectDir }: ModalityItemProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="modality-item mb-2">
      <div
        className={`p-3 rounded-lg border transition-all cursor-pointer ${
          isSelected
            ? 'bg-blue-100 border-blue-300'
            : 'bg-white border-gray-200 hover:border-blue-200'
        }`}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="font-medium text-gray-800">{modality.modalityName}</div>
            <div className="text-sm text-gray-500">
              {modality.totalDirs} 个目录
            </div>
          </div>
          <div className="text-gray-400">
            {isExpanded ? '▼' : '▶'}
          </div>
        </div>
      </div>

      {isExpanded && (
        <div className="dir-list mt-2 ml-4 space-y-1">
          {modality.dirIds.length === 0 ? (
            <div className="text-sm text-gray-400 px-3 py-2">无子目录</div>
          ) : (
            modality.dirIds.map((dirId) => (
              <div
                key={dirId}
                className="dir-item px-3 py-2 text-sm bg-gray-50 hover:bg-blue-50 rounded-lg cursor-pointer transition-colors"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectDir(dirId);
                }}
              >
                <div className="flex items-center">
                  <span className="mr-2">📁</span>
                  <span className="text-gray-700">{dirId}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default FileBrowser;
