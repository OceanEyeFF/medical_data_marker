/**
 * 文件浏览器组件
 * 用于浏览和选择DICOM目录结构
 */

import React, { useState } from 'react';
import { useDicomStore, ModalityDirectory } from '../stores/dicomStore';

interface FileBrowserProps {
  workDir: string | null;
  onSelectDirectory: (modality: ModalityDirectory, dirId: string) => void;
}

function FileBrowser({ workDir, onSelectDirectory }: FileBrowserProps) {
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

  const handleScanDirectory = async () => {
    if (!workDir) {
      setError('请先选择工作目录');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await window.electronAPI.scanDirectory(workDir);
      setModalityDirectories(result);
    } catch (error: any) {
      setError(error.message);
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
    <div className="file-browser bg-gray-50 border-r border-gray-200 w-80 flex flex-col">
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
        {modalityDirectories.length === 0 && !loading && (
          <div className="text-center text-gray-500 mt-8">
            {workDir ? '请点击"扫描目录"开始扫描' : '请先选择工作目录'}
          </div>
        )}

        {modalityDirectories.map((modality, index) => (
          <ModalityItem
            key={modality.modalityType}
            modality={modality}
            isSelected={selectedModalityIndex === index}
            onSelectDir={(dirId) => handleSelectDir(modality, dirId, index)}
          />
        ))}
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
