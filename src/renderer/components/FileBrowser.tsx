/**
 * 文件浏览器组件
 * 用于浏览和选择DICOM目录结构
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useDicomStore, ModalityDirectory } from '../stores/dicomStore';
import { useElectronAPI } from '../hooks/useElectronAPI';
import ContextMenu, { ContextMenuItem } from './ContextMenu';
import DeleteConfirmDialog from './DeleteConfirmDialog';
import type { CaseInfo } from '../../types/fileSystem';

interface FileBrowserProps {
  workDir: string | null;
  onSelectDirectory: (modality: ModalityDirectory, dirId: string) => void;
  onSelectWorkDir?: () => void;
  manualPathMode?: boolean;
  setManualPathMode?: (enabled: boolean) => void;
  manualPath?: string;
  setManualPath?: (path: string) => void;
}

// 文件名截断工具函数 - 30字符限制
const MAX_FILE_NAME_LENGTH = 30;

const truncateFileName = (name: string): string => {
  if (!name || name.length <= MAX_FILE_NAME_LENGTH) return name;
  return name.substring(0, 27) + '...';
};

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
    selectedDirId,
    setModalityDirectories,
    setSelectedModality,
    setLoading,
    setError,
    requestAbort // ✅ 导入终止方法（优化2）
  } = useDicomStore();

  const isElectronReady = useElectronAPI();
  const modalityListRef = useRef<HTMLDivElement>(null);

  // ✨ 标注文件检测状态
  const [annotationStatus, setAnnotationStatus] = useState<{[key: string]: boolean}>({});
  const [isDetectingAnnotations, setIsDetectingAnnotations] = useState(false);

  // ✨ 删除功能状态
  const [contextMenu, setContextMenu] = useState<{
    visible: boolean;
    x: number;
    y: number;
    modalityType: string;
    dirId: string;
  }>({
    visible: false,
    x: 0,
    y: 0,
    modalityType: '',
    dirId: ''
  });

  const [deleteDialog, setDeleteDialog] = useState<{
    visible: boolean;
    caseInfo: CaseInfo | null;
  }>({
    visible: false,
    caseInfo: null
  });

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

  const handleSelectDir = async (modality: ModalityDirectory, dirId: string, index: number) => {
    try {
      // 设置模态（只有当模态真正变化时才清空数据）
      setSelectedModality(modality);

      // 调用onSelectDirectory，加载新数据
      await onSelectDirectory(modality, dirId);
    } catch (error) {
      console.error('[FileBrowser] 目录选择失败:', error);
    }
  };

  // ✨ 标注文件检测函数
  const detectAnnotations = useCallback(async () => {
    if (!workDir || modalityDirectories.length === 0) return;

    setIsDetectingAnnotations(true);
    const statusMap: {[key: string]: boolean} = {};

    try {
      // 并行检测所有病例的annotation.json
      const detectionPromises = modalityDirectories.map(async (modality) => {
        const promises = modality.dirIds.map(async (dirId) => {
          const casePath = `${workDir}/${modality.modalityType}/${dirId}`;
          try {
            const annotation = await window.electronAPI.getCaseAnnotation(casePath);
            return { dirId, hasAnnotation: !!annotation };
          } catch {
            return { dirId, hasAnnotation: false };
          }
        });

        const results = await Promise.all(promises);
        results.forEach(({ dirId, hasAnnotation }) => {
          statusMap[`${modality.modalityType}/${dirId}`] = hasAnnotation;
        });
      });

      await Promise.all(detectionPromises);
      setAnnotationStatus(statusMap);
    } catch (error) {
      console.error('检测标注文件失败:', error);
    } finally {
      setIsDetectingAnnotations(false);
    }
  }, [workDir, modalityDirectories]);

  // 自动检测标注（当扫描完成且有目录数据时）
  useEffect(() => {
    if (modalityDirectories.length > 0 && workDir) {
      detectAnnotations();
    }
  }, [modalityDirectories, workDir, detectAnnotations]);

  // ✨ 右键菜单处理函数
  const handleContextMenu = (e: React.MouseEvent, modalityType: string, dirId: string) => {
    e.preventDefault();
    e.stopPropagation();

    // ✅ 防止并发：如果删除对话框已打开或右键菜单已可见，则忽略
    if (deleteDialog.visible || contextMenu.visible) {
      return;
    }

    setContextMenu({
      visible: true,
      x: e.clientX,
      y: e.clientY,
      modalityType,
      dirId
    });
  };

  // ✨ 删除操作处理
  const handleDeleteClick = async () => {
    if (!workDir || !contextMenu.modalityType || !contextMenu.dirId) return;

    // ✅ 问题8：检查是否已经有删除对话框在显示（防止并发删除）
    if (deleteDialog.visible) {
      console.warn('[FileBrowser] 已有删除操作正在进行，忽略此次请求');
      setContextMenu({ ...contextMenu, visible: false });
      return;
    }

    // 关闭菜单
    setContextMenu({ ...contextMenu, visible: false });

    // 获取病例信息
    const casePath = `${workDir}/${contextMenu.modalityType}/${contextMenu.dirId}`;

    try {
      // ✅ 终止该路径的DCM读取（如果正在进行）
      requestAbort(casePath);
      console.log('[FileBrowser] ⛔ 已请求终止DCM读取:', casePath);

      const caseInfo = await window.electronAPI.getCaseInfo(casePath);
      setDeleteDialog({
        visible: true,
        caseInfo
      });
    } catch (error: any) {
      console.error('获取病例信息失败:', error);
      setError(error.message || '无法获取病例信息');
    }
  };

  // ✨ 删除成功回调
  const handleDeleteSuccess = async () => {
    // 关闭对话框
    setDeleteDialog({ visible: false, caseInfo: null });

    // 刷新病例列表
    await handleScanDirectory();

    // 提示成功（可选）
    console.log('删除成功，已刷新列表');
  };

  // ✨ 删除失败回调
  const handleDeleteError = (error: string) => {
    console.error('删除失败:', error);
    setError(error);
  };

  return (
    <div className="file-browser flex-1 bg-white border-r border-gray-200 flex flex-col h-full">
      {/* 工作目录设置区域 - 固定区块 */}
      <div className="workdir-header p-4 border-b border-gray-200 bg-gray-50 flex-shrink-0">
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
            {truncateFileName(workDir)}
          </div>
        ) : (
          <div className="text-xs text-gray-400 italic">
            未设置目录
          </div>
        )}
      </div>

      {/* 浏览器头部 - 固定区块 */}
      <div className="browser-header p-4 border-b border-gray-200 flex-shrink-0">
        <h2 className="text-lg font-semibold mb-3">文件浏览器</h2>
        <div className="flex gap-2">
          <button
            onClick={handleScanDirectory}
            disabled={loading || !workDir}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
              loading || !workDir
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-blue-500 text-white hover:bg-blue-600'
            }`}
          >
            {loading ? '扫描中...' : '扫描目录'}
          </button>

          <button
            onClick={detectAnnotations}
            disabled={isDetectingAnnotations || !workDir || modalityDirectories.length === 0}
            className={`px-3 py-2 rounded-lg font-medium transition-colors ${
              isDetectingAnnotations || !workDir || modalityDirectories.length === 0
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-green-500 text-white hover:bg-green-600'
            }`}
            title="检测所有病例的标注文件"
          >
            {isDetectingAnnotations ? '检测中...' : '✓'}
          </button>
        </div>
      </div>

      {error && (
        <div className="error-message mx-4 mt-4 p-3 bg-red-100 border border-red-300 rounded-lg text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* 模态目录列表 - 完整显示所有内容 */}
      <div className="modality-list flex-1 overflow-y-auto relative" ref={modalityListRef}>

        {!workDir ? (
          <div className="text-center text-gray-400 mt-8 p-4">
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
          <div className="text-center text-gray-500 mt-8 p-4">
            请点击"扫描目录"开始扫描
          </div>
        ) : (
          <div className="px-4 py-2 pt-0">
            {modalityDirectories.map((modality, index) => (
              <ModalityItem
                key={modality.modalityType}
                modality={modality}
                isSelected={selectedDirId !== null && modality.dirIds.includes(selectedDirId)}
                selectedDirId={selectedDirId}
                onSelectDir={(dirId) => handleSelectDir(modality, dirId, index)}
                annotationStatus={annotationStatus}
                onContextMenu={handleContextMenu}
              />
            ))}
          </div>
        )}
      </div>

      {/* ✨ 右键菜单 */}
      <ContextMenu
        items={[
          {
            label: '打开病例',
            icon: <span>📂</span>,
            onClick: () => {
              if (contextMenu.modalityType && contextMenu.dirId) {
                const modality = modalityDirectories.find(m => m.modalityType === contextMenu.modalityType);
                if (modality) {
                  const index = modalityDirectories.indexOf(modality);
                  handleSelectDir(modality, contextMenu.dirId, index);
                }
              }
            }
          },
          { divider: true },
          {
            label: '删除病例',
            icon: <span>🗑️</span>,
            onClick: handleDeleteClick,
            danger: true
          }
        ]}
        position={{ x: contextMenu.x, y: contextMenu.y }}
        visible={contextMenu.visible}
        onClose={() => setContextMenu({ ...contextMenu, visible: false })}
      />

      {/* ✨ 删除确认对话框 */}
      <DeleteConfirmDialog
        caseInfo={deleteDialog.caseInfo}
        visible={deleteDialog.visible}
        onClose={() => setDeleteDialog({ visible: false, caseInfo: null })}
        onSuccess={handleDeleteSuccess}
        onError={handleDeleteError}
      />
    </div>
  );
}

interface ModalityItemProps {
  modality: ModalityDirectory;
  isSelected: boolean;
  onSelectDir: (dirId: string) => void;
  selectedDirId: string | null;
  annotationStatus: {[key: string]: boolean};
  onContextMenu: (e: React.MouseEvent, modalityType: string, dirId: string) => void;
}

function ModalityItem({ modality, isSelected, onSelectDir, selectedDirId, annotationStatus, onContextMenu }: ModalityItemProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  // 普通子目录列表组件（完整显示所有目录）
  const RegularDirList = ({ dirIds, annotationStatus }: { dirIds: string[]; annotationStatus: {[key: string]: boolean} }) => {
    if (dirIds.length === 0) {
      return (
        <div className="text-sm text-gray-400 px-3 py-2 text-center">
          无子目录
        </div>
      );
    }

    return (
      <div className="dir-list mt-2 ml-4">
        <div className="text-xs text-gray-500 px-3 mb-1">
          共 {dirIds.length} 个目录
        </div>
        <div className="border border-gray-200 rounded-lg overflow-hidden bg-white">
          {dirIds.map((dirId) => {
            const isCurrentDir = selectedDirId === dirId;
            return (
              <div
                key={dirId}
                className={`dir-item px-3 py-2 text-sm cursor-pointer transition-all ${
                  isCurrentDir
                    ? 'bg-blue-500 text-white shadow-md'
                    : 'bg-white hover:bg-blue-50 text-gray-700 border-b border-gray-100 last:border-b-0'
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectDir(dirId);
                }}
                onContextMenu={(e) => onContextMenu(e, modality.modalityType, dirId)}
              >
                <div className="flex items-center">
                  <span className="mr-2">{isCurrentDir ? '🔹' : '📁'}</span>
                  <span className="flex-1 truncate" title={dirId}>
                    {truncateFileName(dirId)}
                  </span>

                  {/* 标注状态指示器 */}
                  <div className="ml-2 flex items-center">
                    {(() => {
                      const caseKey = `${modality.modalityType}/${dirId}`;
                      const hasAnnotation = annotationStatus[caseKey];

                      if (hasAnnotation === undefined) {
                        return null; // 未检测
                      }

                      return hasAnnotation ? (
                        <span className="text-green-500" title="已标注">
                          ✓
                        </span>
                      ) : (
                        <span className="text-gray-300" title="未标注">
                          ⚪
                        </span>
                      );
                    })()}
                  </div>

                  {isCurrentDir && (
                    <span className="ml-2 text-xs bg-blue-600 px-2 py-0.5 rounded">当前</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="modality-section mb-4" data-modality={modality.modalityType}>
      {/* level2-header - 粘性定位 */}
      <div
        className={`level2-header sticky top-0 bg-white border-b-2 border-gray-200 px-4 py-3 cursor-pointer z-10 shadow-sm transition-all duration-200 ${
          isExpanded ? 'bg-blue-50 border-blue-300' : 'hover:bg-gray-50'
        }`}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center justify-between">
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-gray-800 truncate" title={modality.modalityName}>
              {truncateFileName(modality.modalityName)}
            </div>
            <div className="text-sm text-gray-500 mt-1">
              {modality.totalDirs} 个目录
              {selectedDirId && modality.dirIds.includes(selectedDirId) && (
                <span className="ml-2 text-blue-600 font-medium">• 当前工作目录已选中</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-gray-400 transform transition-transform duration-200"
                 style={{ transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)' }}>
              ▶
            </div>
          </div>
        </div>
      </div>

      {/* level3-container - max-height过渡动画 */}
      <div
        className="level3-container overflow-hidden transition-all duration-400 ease-in-out"
        style={{
          maxHeight: isExpanded ? '5000px' : '0'
        }}
      >
        <div className="mt-2">
          <RegularDirList dirIds={modality.dirIds} annotationStatus={annotationStatus} />
        </div>
      </div>
    </div>
  );
}

export default FileBrowser;
