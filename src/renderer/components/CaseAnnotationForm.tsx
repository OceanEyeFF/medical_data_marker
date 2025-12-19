/**
 * 病例标注表单主组件
 * 整合所有表单子组件，提供完整的病例级标注功能
 */

import React, { useState, useCallback, useEffect } from 'react';
import { useCaseStore } from '../stores/caseStore';
import { useConfigStore } from '../stores/configStore';
import { useDicomStore } from '../stores/dicomStore';
import CaseHeader from './CaseHeader';
import FindingsInput from './FindingsInput';
import DiagnosisInput from './DiagnosisInput';
import ExtraInfoTags from './ExtraInfoTags';
import HighValueImageSelector from './HighValueImageSelector';
import ContentExtension from './ContentExtension';
import FormActions from './FormActions';
import ConversionNotice from './ConversionNotice';
import RepairNotice from './RepairNotice';
import type { PatientCaseAnnotation, FormValidationError } from '../../types/textAnnotation';
import type { ConversionInfo } from './ConversionNotice';
import type { RepairInfo } from './RepairNotice';

export interface CaseAnnotationFormProps {
  casePath?: string;
  imageFiles?: string[];
  readonly?: boolean;
  height?: string | number;
  onSave?: (data: PatientCaseAnnotation) => void;
  className?: string;
}

const CaseAnnotationForm: React.FC<CaseAnnotationFormProps> = ({
  casePath,
  imageFiles = [],
  readonly = false,
  height = 'auto',
  onSave,
  className = ''
}) => {
  // Store hooks
  const {
    currentCaseAnnotation,
    saveCaseAnnotation,
    loadCaseAnnotation,
    currentConversionMeta,
    clearConversionMeta,
    currentRepairMeta,
    clearRepairMeta,
    error,
    clearError
  } = useCaseStore();
  const { configs, currentConfig, selectConfig } = useConfigStore();
  const { currentImage } = useDicomStore();

  // Form state
  const [findings, setFindings] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [extraInfo, setExtraInfo] = useState<string[]>([]);
  const [highValueImages, setHighValueImages] = useState<string[]>([]);
  const [content, setContent] = useState<Record<string, any>>({});

  // ======================================
  // [JSON Extension隐藏开关]
  // ======================================
  // 隐藏原因: 简化右侧标注面板，聚焦核心功能（Findings/Diagnosis/ExtraInfo/HighValuePictures）
  // 功能价值: JSON模块提供基于Schema的动态表单，支持扩展字段配置和数据验证
  // 当前状态: Findings+Diagnosis+OtherInfo+HighValuePictures已足够满足标注需求
  // 组件依赖: ContentExtension → JsonEditorWrapper（基于@json-editor/json-editor）
  // 数据流: Findings → Diagnosis → ExtraInfo → HighValueImages → [JSON扩展字段]
  // 恢复方法: 将 hideJsonExtension 设为 false 即可恢复所有扩展字段功能
  // ======================================
  const hideJsonExtension = true;

  // UI state
  const [isDirty, setIsDirty] = useState(false);
  const [isValid, setIsValid] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [validationErrors, setValidationErrors] = useState<FormValidationError[]>([]);

  // 加载现有标注
  useEffect(() => {
    if (casePath) {
      setIsLoading(true);
      loadCaseAnnotation(casePath)
        .then((annotation) => {
          if (annotation) {
            setFindings(annotation.findings || '');
            setDiagnosis(annotation.diagnosis || '');
            setExtraInfo(annotation.extra_info || []);
            setHighValueImages(annotation.high_value_images || []);
            setContent(annotation.content || {});
          } else {
            // 新病例，重置表单
            resetForm();
          }
        })
        .catch((error) => {
          console.error('加载标注失败:', error);
        })
        .finally(() => {
          setIsLoading(false);
          setIsDirty(false);
        });
    }
  }, [casePath, loadCaseAnnotation]);

  // 验证表单
  const validateForm = useCallback(() => {
    const errors: FormValidationError[] = [];

    if (!findings.trim()) {
      errors.push({ path: 'findings', property: 'findings', message: '征象描述不能为空' });
    }

    if (!diagnosis.trim()) {
      errors.push({ path: 'diagnosis', property: 'diagnosis', message: '诊断结论不能为空' });
    }

    setValidationErrors(errors);
    setIsValid(errors.length === 0);
    return errors.length === 0;
  }, [findings, diagnosis]);

  // 监听字段变化进行验证
  useEffect(() => {
    validateForm();
  }, [findings, diagnosis, validateForm]);

  // 标记表单已修改
  const markDirty = useCallback(() => {
    setIsDirty(true);
  }, []);

  // 重置表单
  const resetForm = useCallback(() => {
    setFindings('');
    setDiagnosis('');
    setExtraInfo([]);
    setHighValueImages([]);
    setContent({});
    setIsDirty(false);
    setValidationErrors([]);
  }, []);

  // 保存处理
  const handleSave = useCallback(async () => {
    if (!casePath) {
      alert('请先选择一个病例');
      return;
    }

    if (!validateForm()) {
      alert('请检查表单填写是否完整');
      return;
    }

    setIsSaving(true);

    try {
      const annotationData: PatientCaseAnnotation = {
        id: casePath.split('/').pop() || '',
        path: casePath,
        findings,
        diagnosis,
        extra_info: extraInfo,
        high_value_images: highValueImages,
        content,
        createdAt: currentCaseAnnotation?.createdAt || new Date(),
        updatedAt: new Date(),
        annotatedBy: 'current_user', // TODO: 从用户会话获取
      };

      await saveCaseAnnotation(casePath, annotationData);

      setIsDirty(false);

      if (onSave) {
        onSave(annotationData);
      }

      // 简单提示，避免干扰
      console.log('标注保存成功');
    } catch (error) {
      console.error('保存标注失败:', error);
      alert(`保存失败: ${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      setIsSaving(false);
    }
  }, [casePath, findings, diagnosis, extraInfo, highValueImages, content, currentCaseAnnotation, saveCaseAnnotation, onSave, validateForm]);

  // 重置处理
  const handleReset = useCallback(() => {
    if (isDirty && !confirm('确定要重置表单吗？所有未保存的更改将丢失。')) {
      return;
    }

    if (currentCaseAnnotation) {
      // 恢复到保存的状态
      setFindings(currentCaseAnnotation.findings || '');
      setDiagnosis(currentCaseAnnotation.diagnosis || '');
      setExtraInfo(currentCaseAnnotation.extra_info || []);
      setHighValueImages(currentCaseAnnotation.high_value_images || []);
      setContent(currentCaseAnnotation.content || {});
    } else {
      resetForm();
    }

    setIsDirty(false);
  }, [isDirty, currentCaseAnnotation, resetForm]);

  // 处理扩展内容变化
  const handleContentChange = useCallback((data: Record<string, any>) => {
    setContent(data);
    markDirty();
  }, [markDirty]);

  // 处理扩展内容验证错误
  const handleContentValidationError = useCallback((errors: FormValidationError[]) => {
    // 合并扩展字段验证错误
    setValidationErrors((prev) => {
      const coreErrors = prev.filter(e => !e.property.startsWith('content.'));
      return [...coreErrors, ...errors.map(e => ({ ...e, property: `content.${e.property}` }))];
    });
  }, []);

  // 空状态
  if (!casePath) {
    return (
      <div className={`case-annotation-form empty-state ${className}`}>
        <div className="flex flex-col items-center justify-center h-full text-gray-500 p-8">
          <svg className="w-16 h-16 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
          </svg>
          <p className="text-lg font-medium">请选择一个病例文件夹</p>
          <p className="text-sm text-center mt-2">
            从左侧目录树中选择第三级文件夹<br />
            开始标注工作
          </p>
        </div>
      </div>
    );
  }

  // 加载状态
  if (isLoading) {
    return (
      <div className={`case-annotation-form loading ${className}`}>
        <div className="flex flex-col items-center justify-center h-full">
          <svg className="animate-spin h-8 w-8 text-blue-600" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <p className="mt-2 text-gray-600">加载标注数据...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`case-annotation-form flex flex-col ${className}`}
      style={{ height }}
    >
      {/* 病例头部 */}
      <CaseHeader
        casePath={casePath}
        imageCount={imageFiles.length}
        annotationStatus={isDirty ? 'editing' : (currentCaseAnnotation ? 'saved' : 'new')}
      />

      {/* 配置选择器 */}
      <div className="config-selector mb-4">
        <div className="bg-white/80 backdrop-blur-sm rounded-xl p-4 border border-gray-200/50 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-xl">🎯</span>
            <div>
              <h3 className="text-sm font-semibold text-gray-800">当前使用的标注模板</h3>
              <p className="text-xs text-gray-600">选择适合的AI训练数据标注模板</p>
            </div>
          </div>

          {configs.length === 0 ? (
            <div className="text-center py-6 bg-white/60 backdrop-blur-sm rounded-lg border border-gray-200/50">
              <div className="text-4xl mb-3">📋</div>
              <p className="text-sm font-semibold text-gray-600 mb-2">暂无可用标注模板</p>
              <p className="text-xs text-gray-500 mb-4">请先在配置管理中创建AI训练数据标注模板</p>
              <button
                onClick={() => {
                  // 触发配置管理窗口打开事件
                  const event = new CustomEvent('openConfigManager');
                  window.dispatchEvent(event);
                }}
                className="px-4 py-2 bg-gradient-to-r from-blue-500 to-purple-600 text-white text-sm font-medium rounded-xl hover:shadow-lg hover:shadow-blue-500/30 transition-all duration-300 transform hover:scale-105"
              >
                🎯 去创建配置
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <select
                value={currentConfig?.id || ''}
                onChange={(e) => {
                  const configId = e.target.value;
                  if (configId) {
                    selectConfig(configId);
                  }
                }}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white/70 backdrop-blur-sm transition-all duration-300 hover:bg-white/90"
              >
                <option value="">请选择标注模板...</option>
                {configs.map((config) => (
                  <option key={config.id} value={config.id}>
                    {config.name} - {config.description}
                  </option>
                ))}
              </select>

              {currentConfig && (
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <span className="px-2 py-1 bg-gradient-to-r from-blue-50 to-purple-50 text-blue-600 rounded-md border border-blue-200/50">
                    ✅ 当前配置: {currentConfig.name}
                  </span>
                  <span className="text-gray-400">|</span>
                  <span className="text-gray-500">
                    {Object.keys(currentConfig.schema?.properties || {}).length} 个扩展字段
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 状态指示器 */}
      {isDirty && (
        <div className="status-indicator mb-3 px-3 py-2 bg-amber-50 border border-amber-200 rounded-md">
          <span className="text-sm text-amber-700 flex items-center">
            <span className="w-2 h-2 bg-amber-400 rounded-full mr-2"></span>
            有未保存的更改
          </span>
        </div>
      )}

      {/* 验证错误显示 */}
      {validationErrors.length > 0 && (
        <div className="validation-errors mb-3 px-3 py-2 bg-red-50 border border-red-200 rounded-md">
          <ul className="text-sm text-red-700 space-y-1">
            {validationErrors.map((error, index) => (
              <li key={index} className="flex items-center">
                <span className="w-2 h-2 bg-red-400 rounded-full mr-2"></span>
                <strong>{error.property}:</strong>&nbsp;{error.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 全局错误显示 */}
      {error && (
        <div className="error-notification mb-3 px-3 py-2 bg-red-50 border border-red-200 rounded-md">
          <div className="flex items-start gap-2">
            <span className="text-red-600 text-sm">⚠️</span>
            <div className="flex-1 min-w-0">
              <h4 className="text-sm font-medium text-red-800">加载失败</h4>
              <p className="text-sm text-red-700 mt-1 break-words">{error}</p>
            </div>
            <button
              type="button"
              onClick={clearError}
              className="text-red-600 hover:text-red-800 text-sm font-medium"
              title="清除错误"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* JSON格式转换提示 (阶段4: 格式兼容性转换) */}
      {currentConversionMeta && (
        <ConversionNotice
          conversionInfo={currentConversionMeta as ConversionInfo}
          onDismiss={clearConversionMeta}
          dismissible={true}
        />
      )}

      {/* JSON语法修复提示 (阶段5: JSON语法修复) */}
      {currentRepairMeta && (
        <RepairNotice
          repairInfo={currentRepairMeta as RepairInfo}
          onDismiss={clearRepairMeta}
          dismissible={true}
        />
      )}

      {/* 表单内容区 - 可滚动 */}
      <div className="form-content flex-1 overflow-y-auto px-1">
        {/* 征象输入 */}
        <FindingsInput
          value={findings}
          onChange={(v) => { setFindings(v); markDirty(); }}
          readonly={readonly}
        />

        {/* 诊断输入 */}
        <DiagnosisInput
          value={diagnosis}
          onChange={(v) => { setDiagnosis(v); markDirty(); }}
          readonly={readonly}
        />

        {/* 额外信息标签 */}
        <ExtraInfoTags
          tags={extraInfo}
          onChange={(v) => { setExtraInfo(v); markDirty(); }}
          readonly={readonly}
        />

        {/* 高价值图像选择 */}
        <HighValueImageSelector
          availableImages={imageFiles}
          selectedImages={highValueImages}
          onChange={(v) => { setHighValueImages(v); markDirty(); }}
          currentViewingImage={currentImage?.filePath?.split('/').pop()}
          readonly={readonly}
        />

        {/* ======================================
             [已隐藏] 扩展内容 (JSON Editor)
             用途: 基于currentConfig.schema动态生成扩展字段表单
             组件: ContentExtension → JsonEditorWrapper（基于@json-editor/json-editor）
             功能:
               - 支持自定义标注数据结构
               - 基于JSON Schema动态表单生成
               - 提供JSON编辑器界面和数据验证
               - 可折叠显示，默认collapsed=true
             价值: 允许高级用户自定义扩展字段，满足特殊标注需求
             数据流: Findings → Diagnosis → ExtraInfo → HighValueImages → [JSON扩展字段]
             触发条件: currentConfig?.schema 存在时显示扩展字段编辑器
             隐藏原因: 当前使用固定字段（Findings/Diagnosis/ExtraInfo/HighValuePictures）已足够
             未来恢复: 将 hideJsonExtension 设为 false
             ====================================== */}
        {!hideJsonExtension && currentConfig?.schema && (
          <ContentExtension
            schema={currentConfig.schema}
            value={content}
            onChange={handleContentChange}
            onValidationError={handleContentValidationError}
            readonly={readonly}
            collapsed={true}
          />
        )}
      </div>

      {/* 操作按钮 */}
      <FormActions
        isDirty={isDirty}
        isValid={isValid}
        isSaving={isSaving}
        readonly={readonly}
        onSave={handleSave}
        onReset={handleReset}
      />
    </div>
  );
};

export default CaseAnnotationForm;
