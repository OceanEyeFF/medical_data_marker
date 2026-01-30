/**
 * 主布局组件
 * 整合所有功能面板的布局
 */

import React, { useState, useEffect } from 'react';

// ✨ 阶段4: 布局优化 - 功能开关
/**
 * 功能开关配置
 * 用于控制UI组件的显示/隐藏，便于功能隔离和调试
 */
const FEATURE_FLAGS = {
  ENABLE_LOCAL_FILE_MODE: false,  // ⚠️ 本地文件模式已禁用 (阶段4布局优化)
  ENABLE_DIRECTORY_MODE: true,    // ✅ 目录模式启用
} as const;

import FileBrowser from './FileBrowser';
import { FileSelector, SelectedFile } from './FileSelector';
import DicomViewer from './DicomViewer';
import CaseAnnotationForm from './CaseAnnotationForm';
import ConfigManager from './ConfigManager/ConfigManager';
import { useDicomStore, ModalityDirectory, DicomSequence } from '../stores/dicomStore';
import { useCaseStore } from '../stores/caseStore';
import { useConfigStore } from '../stores/configStore';
import { useAnnotationStore } from '../stores/annotationStore';
import { useElectronAPI } from '../hooks/useElectronAPI';
import { DicomWorkflow } from '../utils/dicomWorkflow';
import { dicomFileManager } from '../utils/dicomFileManager';
import { ensureInitialization } from '../utils/cornerstoneInit';
import { Enums } from '@cornerstonejs/core';

function MainLayout() {
  // 调试：组件生命周期追踪
  const componentMountTime = React.useRef(Date.now());
  console.log('[MainLayout] 🔄 [组件挂载] MainLayout组件已挂载', {
    timestamp: new Date().toISOString(),
    mountTime: componentMountTime.current
  });

  React.useEffect(() => {
    return () => {
      console.log('[MainLayout] 🔚 [组件卸载] MainLayout组件即将卸载', {
        timestamp: new Date().toISOString(),
        uptime: Date.now() - componentMountTime.current
      });
    };
  }, []);

  // ✨ 阶段4: 布局优化 - 状态管理
  const [workDir, setWorkDir] = useState<string | null>(null);
  const [cornerstoneError, setCornerstoneError] = useState<string | null>(null);
  const [showConfigManager, setShowConfigManager] = useState(false);

  // ✨ 左侧栏隐藏/显示功能
  const [isLeftPanelVisible, setIsLeftPanelVisible] = useState(true);

  // @deprecated 阶段4: 本地文件模式已禁用，保留代码以便将来恢复
  const [activeTab, setActiveTab] = useState<'directory' | 'local'>('local');
  const [selectedLocalFile, setSelectedLocalFile] = useState<SelectedFile & { imageId?: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [manualPathMode, setManualPathMode] = useState(false);
  const [manualPath, setManualPath] = useState('');

  const isElectronReady = useElectronAPI();

  // ✨ 阶段4: 布局优化 - 自适应高度
  // DicomViewer现在使用flex布局自适应父容器高度，无需固定高度计算

  const {
    sequences,
    selectedSequence,
    currentImageIndex,
    currentImage,
    setSelectedSequence,
    setCurrentImageIndex,
    setError,
    selectedModality,
    selectedDirId
  } = useDicomStore();

  // ✨ 阶段3.2: 病例标注状态管理
  const { cases, selectedCasePath, currentCaseAnnotation } = useCaseStore();

  // ✨ 阶段3.2: 标注系统初始化 - 加载配置和标注数据
  const { loadConfigs, configs, selectConfig } = useConfigStore();
  const { loadAnnotations } = useAnnotationStore();

  // 调试：useCallback稳定依赖项
  const stableLoadConfigs = React.useCallback(() => {
    return loadConfigs();
  }, [loadConfigs]);

  const stableLoadAnnotations = React.useCallback(() => {
    return loadAnnotations();
  }, [loadAnnotations]);

  const stableSelectConfig = React.useCallback((id: string) => {
    return selectConfig(id);
  }, [selectConfig]);

  const stableSetError = React.useCallback((error: string | null) => {
    return setError(error);
  }, [setError]);

  // 调试：追踪所有状态变化
  React.useEffect(() => {
    console.log('[MainLayout] 🔄 [状态变化]', {
      sequencesCount: sequences.length,
      selectedSequenceUID: selectedSequence?.seriesUID,
      currentImageIndex,
      selectedModality: selectedModality?.modalityType,
      selectedDirId,
      timestamp: new Date().toISOString()
    });
  }, [sequences, selectedSequence, currentImageIndex, selectedModality, selectedDirId]);

  // 调试：追踪所有useEffect执行
  React.useEffect(() => {
    console.log('[MainLayout] 🔄 [useEffect] 标注系统初始化执行', {
      timestamp: new Date().toISOString()
    });
    return () => {
      console.log('[MainLayout] 🔚 [useEffect] 标注系统初始化清理', {
        timestamp: new Date().toISOString()
      });
    };
  }, [stableLoadConfigs, stableLoadAnnotations, stableSelectConfig, stableSetError]);

  // 组件加载时初始化标注相关数据
  useEffect(() => {
    console.log('[MainLayout] 🔄 [useEffect] 标注系统初始化逻辑执行', {
      timestamp: new Date().toISOString(),
      hasStableLoadConfigs: !!stableLoadConfigs,
      hasStableLoadAnnotations: !!stableLoadAnnotations,
      hasStableSelectConfig: !!stableSelectConfig,
      hasStableSetError: !!stableSetError,
      stableLoadConfigsRef: stableLoadConfigs?.toString?.(),
      stableLoadAnnotationsRef: stableLoadAnnotations?.toString?.(),
      stableSelectConfigRef: stableSelectConfig?.toString?.(),
      stableSetErrorRef: stableSetError?.toString?.()
    });

    const initializeAnnotationSystem = async () => {
      try {
        console.log('[MainLayout] 🔄 [标注系统] 开始初始化', {
          timestamp: new Date().toISOString()
        });

        // 加载配置
        await stableLoadConfigs();
        console.log('[MainLayout] ✅ [标注系统] 加载配置完成', {
          timestamp: new Date().toISOString()
        });

        // 加载标注
        await stableLoadAnnotations();
        console.log('[MainLayout] ✅ [标注系统] 加载标注完成', {
          timestamp: new Date().toISOString()
        });

        // 自动选择第一个配置作为默认配置
        const { configs, currentConfig } = useConfigStore.getState();
        if (configs.length > 0 && !currentConfig) {
          // 优先选择默认配置，如果没有默认配置则选择第一个
          const defaultConfig = configs.find(c => c.isDefault);
          const configToSelect = defaultConfig || configs[0];
          stableSelectConfig(configToSelect.id);
          console.log('[MainLayout] ✅ [标注系统] 选择配置完成', {
            configId: configToSelect.id,
            timestamp: new Date().toISOString()
          });
        }

        console.log('[MainLayout] ✅ [标注系统] 初始化完成', {
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        console.error('[MainLayout] ❌ [标注系统] 初始化失败', {
          error: error instanceof Error ? error.message : String(error),
          timestamp: new Date().toISOString()
        });
        stableSetError(`初始化标注系统失败: ${error instanceof Error ? error.message : '未知错误'}`);
      }
    };

    initializeAnnotationSystem();
  }, [stableLoadConfigs, stableLoadAnnotations, stableSelectConfig, stableSetError]);

  // 监听配置管理窗口打开事件
  useEffect(() => {
    const handleOpenConfigManager = () => {
      setShowConfigManager(true);
    };

    window.addEventListener('openConfigManager', handleOpenConfigManager);
    return () => {
      window.removeEventListener('openConfigManager', handleOpenConfigManager);
    };
  }, []);

  // 构建当前图像的imageIds
  const imageIds = React.useMemo(() => {
    if (!selectedSequence?.images?.length) {
      console.log('[MainLayout] ⚠️ [imageIds] 空序列，返回空数组', {
        hasSelectedSequence: !!selectedSequence,
        imagesLength: selectedSequence?.images?.length || 0,
        sequenceUID: selectedSequence?.seriesUID
      });
      return [];
    }

    const ids = selectedSequence.images.map(image => {
      // 使用预注册的imageId (dicomfile:格式)
      // 这些imageId在DicomWorkflow中已经注册到fileManager
      if (image.imageId) {
        return image.imageId;
      }

      // 备用方案：如果没有imageId，使用文件名作为标识符
      return `unknown:${image.filePath}`;
    });

    console.log('[MainLayout] ✅ [imageIds] 计算完成', {
      count: ids.length,
      sequenceUID: selectedSequence.seriesUID,
      firstImageId: ids[0]
    });

    return ids;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSequence?.images]);

  /**
   * 处理工作目录选择
   */
  const handleWorkDirSelect = async () => {
    // 如果是手动输入模式
    if (manualPathMode) {
      if (!manualPath.trim()) {
        setError('请输入目录路径');
        return;
      }
      setWorkDir(manualPath.trim());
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

    try {
      const selectedDir = await window.electronAPI.selectDirectory();
      if (selectedDir) {
        setWorkDir(selectedDir);
      }
    } catch (error) {
      console.error('选择目录失败:', error);
      setError(error instanceof Error ? error.message : String(error));
      // 如果对话框失败，提示用户使用手动输入模式
      setError(`选择目录失败: ${error instanceof Error ? error.message : String(error)}\n\n如果文件对话框无法选择文件夹，请尝试使用"手动输入"模式。`);
    }
  };

  // 处理目录选择
  const handleSelectDirectory = async (modality: ModalityDirectory, dirId: string) => {
    console.log('[MainLayout] 🔄 [handleSelectDirectory] 开始处理目录选择', {
      modalityType: modality.modalityType,
      dirId,
      timestamp: new Date().toISOString()
    });

    if (!workDir) {
      const errorMsg = '请先设置工作目录';
      console.error('[MainLayout] ❌ [handleSelectDirectory]', errorMsg);
      setError(errorMsg);
      return;
    }

    try {
      setError(null);

      // 构建完整的病例路径 (第三级文件夹作为病例)
      // 注意: 在渲染进程中使用字符串拼接，避免Node.js path模块
      const casePath = `${workDir}/${modality.modalityType}/${dirId}`;

      console.log('[MainLayout] 🔄 [handleSelectDirectory] 开始加载DICOM', {
        workDir,
        modalityType: modality.modalityType,
        dirId,
        casePath,
        timestamp: new Date().toISOString()
      });

      // ✨ 阶段3.3: 连接病例导航与病例标注
      // 1. 加载DICOM序列到查看器
      await DicomWorkflow.loadDicomDirectory(workDir, modality.modalityType, dirId);

      // 2. 更新病例标注状态 - 告诉右侧面板当前选择的是哪个病例
      await useCaseStore.getState().selectCase(casePath);

      console.log('[MainLayout] ✅ [handleSelectDirectory] 已选择病例:', casePath);
    } catch (error) {
      console.error('[MainLayout] ❌ [handleSelectDirectory] 加载DICOM失败:', error);
      setError(error instanceof Error ? error.message : String(error));
    }
  };

  // 处理序列变化
  const handleSequenceChange = (sequence: DicomSequence | null) => {
    setSelectedSequence(sequence);
  };

  // 处理图像索引变化
  const handleImageIndexChange = React.useCallback((index: number) => {
    setCurrentImageIndex(index);
  }, []);

  // 处理DICOM查看器错误
  const handleViewerError = React.useCallback((error: Error) => {
    setCornerstoneError(error.message);
  }, []);

  /**
   * 处理本地文件选择
   */
  const handleLocalFileSelect = async (file: SelectedFile) => {
    setLoading(true);

    try {
      console.log('[MainLayout] 开始读取文件:', file.path);

      // 确保Cornerstone3D已初始化（关键修复！）
      console.log('[MainLayout] 确保Cornerstone3D已初始化...');
      await ensureInitialization();

      // 通过IPC读取本地DICOM文件
      const result = await window.electronAPI.readLocalDicomFile(file.path);

      if (!result.success) {
        throw new Error(result.error || '读取文件失败');
      }

      if (!result.data) {
        throw new Error('文件数据为空');
      }

      console.log('[MainLayout] 文件读取成功:', {
        fileName: result.fileName,
        fileSize: result.fileSize,
      });

      // 注册文件到DicomFileManager（现在Cornerstone3D已初始化）
      const imageId = dicomFileManager.registerFile(file.path, result.data);

      console.log('[MainLayout] ✅ 文件已注册到wadouri:', imageId);

      // 保存选中的文件信息
      setSelectedLocalFile({
        ...file,
        imageId,
      });

    } catch (error) {
      console.error('[MainLayout] ❌ 文件处理失败:', error);
      setError(`处理DICOM文件失败: ${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setLoading(false);
    }
  };

  /**
   * 清理本地文件
   */
  const handleClearLocalFile = () => {
    setSelectedLocalFile(null);
    dicomFileManager.clearCache();
    console.log('[MainLayout] 文件已清理');
  };

  return (
    <div className="main-layout flex flex-col h-screen bg-gray-100">
      {/* 顶部标题栏 */}
      <header className="header-bar bg-white border-b border-gray-200 px-6 py-3 shadow-sm">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-800">医疗数据标记工具</h1>

          {/* 工具栏区域 */}
          <div className="flex items-center gap-3">
            {/* 工作目录快速设置 */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600">工作目录:</span>
              <span
                className="text-sm font-mono bg-gray-100 px-2 py-1 rounded max-w-xs
                          truncate cursor-pointer hover:bg-gray-200"
                onClick={handleWorkDirSelect}
                title={workDir || '点击选择目录'}
              >
                {workDir || '未设置'}
              </span>
            </div>

            {/* 分隔线 */}
            <div className="h-6 w-px bg-gray-300"></div>

            {/* 主要操作按钮 */}
            <button
              className="text-sm px-4 py-2 bg-blue-500 text-white rounded-md
                         hover:bg-blue-600 transition-colors duration-200
                         focus:outline-none focus:ring-2 focus:ring-blue-500"
              onClick={handleWorkDirSelect}
            >
              选择目录
            </button>

            {/* 配置管理按钮 */}
            <button
              className="text-sm px-4 py-2 bg-green-500 text-white rounded-md
                         hover:bg-green-600 transition-colors duration-200
                         focus:outline-none focus:ring-2 focus:ring-green-500"
              onClick={() => setShowConfigManager(true)}
            >
              配置管理
            </button>
          </div>
        </div>
      </header>

      {/* 主要内容区域 */}
      <div className="content-area flex-1 flex overflow-hidden">
        {/* 左侧文件浏览器/选择器 */}
        <div className={`left-panel bg-white border-r border-gray-200 flex flex-col
                         transition-all duration-300 ease-in-out overflow-hidden
                         ${isLeftPanelVisible ? 'w-80 opacity-100' : 'w-0 opacity-0'}`}>
          <div className="flex min-h-0 flex-1 flex-col">
          {/* ✨ 阶段4: 布局优化 - 标签页导航 (条件渲染) */}
          {FEATURE_FLAGS.ENABLE_LOCAL_FILE_MODE && (
            <div className="tab-nav bg-gray-50 border-b border-gray-200 flex">
              <button
                onClick={() => setActiveTab('local')}
                className={`flex-1 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'local'
                    ? 'border-blue-500 text-blue-600 bg-blue-50'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                本地文件
              </button>
              <button
                onClick={() => setActiveTab('directory')}
                className={`flex-1 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'directory'
                    ? 'border-blue-500 text-blue-600 bg-blue-50'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                目录浏览
              </button>
            </div>
          )}

          {/* ✨ 阶段4: 布局优化 - 标签页内容 (简化) */}
          <div className="tab-content flex-1 overflow-hidden">
            {/* @deprecated 阶段4: 本地文件模式已禁用，保留代码以便将来恢复 */}
            {FEATURE_FLAGS.ENABLE_LOCAL_FILE_MODE ? (
              activeTab === 'local' ? (
                <div className="p-4">
                  <FileSelector onFileSelect={handleLocalFileSelect} />

                  {selectedLocalFile && (
                    <div className="mt-6 pt-6 border-t border-gray-200">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-medium text-gray-900">
                            当前文件
                          </h3>
                          <p className="text-sm text-gray-500">
                            {selectedLocalFile.name}
                          </p>
                        </div>
                        <button
                          onClick={handleClearLocalFile}
                          className="ml-4 px-3 py-1 text-sm text-red-600 hover:text-red-800"
                        >
                          清除
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <FileBrowser
                  workDir={workDir}
                  onSelectDirectory={handleSelectDirectory}
                  onSelectWorkDir={handleWorkDirSelect}
                  manualPathMode={manualPathMode}
                  setManualPathMode={setManualPathMode}
                  manualPath={manualPath}
                  setManualPath={setManualPath}
                />
              )
            ) : (
              // ✨ 阶段4: 布局优化 - 统一渲染FileBrowser (目录浏览模式)
              <FileBrowser
                workDir={workDir}
                onSelectDirectory={handleSelectDirectory}
                onSelectWorkDir={handleWorkDirSelect}
                manualPathMode={manualPathMode}
                setManualPathMode={setManualPathMode}
                manualPath={manualPath}
                setManualPath={setManualPath}
              />
            )}
          </div>
          </div>
        </div>

        {/* 左侧栏切换按钮 */}
        <button
          className={`fixed left-0 top-1/2 transform -translate-y-1/2 z-50
                     bg-blue-500 hover:bg-blue-600 text-white rounded-r-lg
                     px-3 py-6 shadow-lg transition-all duration-300 ease-in-out
                     ${isLeftPanelVisible ? 'translate-x-80' : 'translate-x-0'}`}
          onClick={() => setIsLeftPanelVisible(!isLeftPanelVisible)}
          title={isLeftPanelVisible ? '收起左侧栏' : '展开左侧栏'}
        >
          <span className={`transform transition-transform duration-300 inline-block
                           ${isLeftPanelVisible ? 'rotate-0' : 'rotate-180'}`}>
            ◀
          </span>
        </button>

        {/* ✨ 阶段4: 布局优化 - 中央查看器区域 (动态高度) */}
        {/* ✨ 阶段4.2: 宽度权重优化 - 中间面板获得更多空间 */}
        <div className="center-panel flex-[2] flex flex-col bg-gray-800">
          {/* 查看器标题栏 */}
          <div className="panel-header bg-gray-900 border-b border-gray-700 px-4 py-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                DICOM 查看器
                {/* 🆕 病例名显示 */}
                {selectedCasePath && (
                  <span className="text-sm font-normal text-gray-400 ml-3">
                    - {selectedCasePath.split('/').pop()}
                  </span>
                )}
              </h2>
              {selectedLocalFile ? (
                <div className="flex items-center gap-3">
                  {loading && (
                    <div className="flex items-center text-sm text-blue-400">
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      处理中...
                    </div>
                  )}
                  <div className="text-sm text-gray-300">
                    {selectedLocalFile.name}
                  </div>
                </div>
              ) : selectedSequence ? (
                <div className="text-sm text-gray-300">
                  {selectedSequence.seriesDescription}
                </div>
              ) : null}
            </div>
          </div>

          {/* 查看器主体 */}
          <div className="panel-content flex-1 relative p-0">
            {/* 调试：渲染条件检查 */}
            {(() => {
              const renderCondition = cornerstoneError
                ? 'cornerstoneError'
                : selectedLocalFile?.imageId
                ? 'selectedLocalFile'
                : imageIds.length > 0
                ? 'imageIds'
                : 'default';

              console.log('[MainLayout] 🎯 [渲染条件检查]', {
                condition: renderCondition,
                cornerstoneError: !!cornerstoneError,
                hasSelectedLocalFile: !!selectedLocalFile?.imageId,
                imageIdsLength: imageIds.length,
                selectedSequenceUID: selectedSequence?.seriesUID
              });

              return null;
            })()}

            {cornerstoneError ? (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-900 text-white">
                <div className="text-center">
                  <div className="text-lg mb-2">Cornerstone3D 初始化失败</div>
                  <div className="text-sm text-gray-400">{cornerstoneError}</div>
                </div>
              </div>
            ) : selectedLocalFile?.imageId ? (
              <DicomViewer
                imageId={selectedLocalFile.imageId}
                fileName={selectedLocalFile.name}
                viewportType={Enums.ViewportType.STACK}
                onError={(error) => {
                  setCornerstoneError(error.message);
                }}
              />
            ) : imageIds.length > 0 ? (
              <DicomViewer
                imageIds={imageIds}
                currentIndex={currentImageIndex}
                onIndexChange={(index) => {
                  console.log('[MainLayout] 图像索引变化:', currentImageIndex, '→', index);
                  setCurrentImageIndex(index);
                }}
                viewportType={Enums.ViewportType.STACK}
                onError={(error) => {
                  setCornerstoneError(error.message);
                }}
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-900 text-gray-400">
                <div className="text-center">
                  <div className="text-4xl mb-4">🖼️</div>
                  <div className="text-lg mb-2">请选择一个DICOM文件</div>
                  <div className="text-sm">通过左侧面板选择本地文件或目录</div>
                </div>
              </div>
            )}
          </div>

          {/* 🗑️ 已移除：中间面板 ImageNavigator（移至左侧） */}
          {/* ✨ 预留区域 - 未来扩展 (已隐藏以释放空间) */}
          {sequences.length > 0 && false && (
            <div className="future-extension-panel h-[100px] bg-gray-50 border-t border-gray-200 p-3">
              <div className="text-xs text-gray-500 text-center">
                图像工具/参数面板预留区域 (即将推出)
              </div>
            </div>
          )}
        </div>

        {/* ✨ 阶段3.2: 病例标注表单集成 - 右侧标注面板 */}
        {/* ✨ 阶段4.3: 移除宽度限制 - 让中间面板获得更多扩展空间 */}
        <aside className="right-panel flex-1 max-w-[600px] bg-gray-50 border-l border-gray-200 flex flex-col">
          <div className="panel-header bg-white border-b border-gray-200 px-4 py-3">
            <h2 className="text-lg font-semibold text-gray-800">病例标注</h2>
            {/* 🗑️ 已移除：右侧标题病例名显示 */}
          </div>
          {sequences.length > 0 && (
            <div className="control-panel bg-white border-b border-gray-200 flex-shrink-0">
              <div className="sequence-selector px-4 py-2 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <label className="text-xs text-gray-500 whitespace-nowrap">序列:</label>
                  <select
                    value={selectedSequence?.seriesUID || ''}
                    onChange={(e) => {
                      const sequence = sequences.find(s => s.seriesUID === e.target.value);
                      if (sequence) handleSequenceChange(sequence);
                    }}
                    className="flex-1 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    {sequences.map((seq) => (
                      <option key={seq.seriesUID} value={seq.seriesUID}>
                        {seq.seriesDescription || seq.modality} ({seq.images?.length || 0}张)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedSequence && (
                <div className="image-slider px-4 py-3">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleImageIndexChange(Math.max(0, currentImageIndex - 1))}
                      disabled={currentImageIndex <= 0}
                      className="p-1 text-gray-600 hover:text-blue-600 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      ◀
                    </button>

                    <div className="flex-1">
                      <input
                        type="range"
                        min="0"
                        max={(selectedSequence.images?.length || 1) - 1}
                        value={currentImageIndex}
                        onChange={(e) => handleImageIndexChange(Number(e.target.value))}
                        className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer
                                   [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4
                                   [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-blue-500
                                   [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full
                                   [&::-moz-range-thumb]:bg-blue-500"
                      />
                    </div>

                    <button
                      onClick={() => handleImageIndexChange(Math.min((selectedSequence.images?.length || 1) - 1, currentImageIndex + 1))}
                      disabled={currentImageIndex >= (selectedSequence.images?.length || 1) - 1}
                      className="p-1 text-gray-600 hover:text-blue-600 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      ▶
                    </button>
                  </div>

                  <div className="text-center text-xs text-gray-600 mt-1">
                    图像 {currentImageIndex + 1} / {selectedSequence.images?.length || 0}
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="panel-content flex-1 overflow-hidden">
            <CaseAnnotationForm
              casePath={selectedCasePath || undefined}
              imageFiles={selectedSequence?.images.map(img => img.filePath.split('/').pop() || '') || []}
              // ✨ 阶段4.1: 优化高度计算，更充分利用屏幕空间
              height={sequences.length > 0 ? "calc(100vh - 56px - 110px)" : "calc(100vh - 56px)"}
              onSave={(data) => {
                console.log('[MainLayout] 病例标注保存成功:', data);
              }}
            />
          </div>
        </aside>
      </div>

      {/* 配置管理模态窗口 */}
      {showConfigManager && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
             style={{ isolation: 'isolate' }}>
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-800">配置管理</h2>
              <button
                onClick={() => setShowConfigManager(false)}
                className="text-gray-500 hover:text-gray-700 text-2xl font-bold w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100"
              >
                ×
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <ConfigManager />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MainLayout;
