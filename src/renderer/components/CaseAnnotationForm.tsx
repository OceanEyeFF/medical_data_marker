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
import type { PatientCaseAnnotation, FormValidationError } from '../../types/textAnnotation';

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
  const { currentCaseAnnotation, saveCaseAnnotation, loadCaseAnnotation } = useCaseStore();
  const { currentConfig } = useConfigStore();
  const { currentImage } = useDicomStore();

  // Form state
  const [findings, setFindings] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [extraInfo, setExtraInfo] = useState<string[]>([]);
  const [highValueImages, setHighValueImages] = useState<string[]>([]);
  const [content, setContent] = useState<Record<string, any>>({});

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

        {/* 扩展内容 (JSON Editor) */}
        {currentConfig?.schema && (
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
