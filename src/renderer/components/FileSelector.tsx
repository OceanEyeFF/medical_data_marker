/**
 * 本地DICOM文件选择器组件
 * 用于选择本地单个DICOM文件进行渲染
 */

import React, { useState } from 'react';

export interface SelectedFile {
  id: string;
  name: string;
  path: string;
  size: number;
  type: string;
}

interface FileSelectorProps {
  onFileSelect: (file: SelectedFile) => void;
}

export const FileSelector: React.FC<FileSelectorProps> = ({ onFileSelect }) => {
  const [files, setFiles] = useState<SelectedFile[]>([]);
  const [loading, setLoading] = useState(false);

  /**
   * 选择DICOM文件 - 使用Electron dialog API获取完整路径
   */
  const handleFileSelect = async () => {
    setLoading(true);

    try {
      // 使用IPC调用打开文件选择对话框
      const result = await window.electronAPI.selectDicomFile();

      if (!result) {
        console.log('[FileSelector] 用户取消了文件选择');
        setLoading(false);
        return;
      }

      const fileItem: SelectedFile = {
        id: crypto.randomUUID(),
        name: result.fileName,
        path: result.filePath,
        size: 0, // 暂时未知大小，后续可以从主进程获取
        type: 'application/dicom',
      };

      setFiles([fileItem]);

      // 通知父组件文件已选择
      onFileSelect(fileItem);

      console.log('[FileSelector] 文件已选择:', fileItem);
    } catch (error) {
      console.error('[FileSelector] 文件选择失败:', error);
      alert(`文件选择失败: ${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="file-selector">
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          选择DICOM文件
        </label>
        <button
          onClick={handleFileSelect}
          disabled={loading}
          className="w-full px-4 py-2 bg-blue-500 text-white rounded-lg font-medium
                     hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed
                     transition-colors duration-200"
        >
          {loading ? (
            <span className="flex items-center justify-center">
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              打开对话框...
            </span>
          ) : (
            '选择DICOM文件'
          )}
        </button>
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-gray-700">已选择文件:</h4>
          {files.map((file) => (
            <div
              key={file.id}
              className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {file.name}
                </p>
                <p className="text-sm text-gray-500">
                  {(file.size / 1024).toFixed(1)} KB
                </p>
              </div>
              <div className="ml-4">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                  就绪
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
