/**
 * 表单操作按钮组件
 * 提供保存、重置等操作按钮，带加载状态
 */

import React from 'react';

export interface FormActionsProps {
  isDirty: boolean;
  isValid: boolean;
  isSaving: boolean;
  readonly: boolean;
  onSave: () => void;
  onReset: () => void;
}

const FormActions: React.FC<FormActionsProps> = ({
  isDirty,
  isValid,
  isSaving,
  readonly,
  onSave,
  onReset
}) => {
  if (readonly) return null;

  return (
    <div className="form-actions flex justify-end space-x-3 pt-4 border-t border-gray-200">
      <button
        onClick={onReset}
        disabled={!isDirty || isSaving}
        className="px-4 py-2 text-sm font-medium text-gray-700 bg-white
                   border border-gray-300 rounded-md hover:bg-gray-50
                   disabled:opacity-50 disabled:cursor-not-allowed"
      >
        重置
      </button>

      <button
        onClick={onSave}
        disabled={!isDirty || !isValid || isSaving}
        className="px-4 py-2 text-sm font-medium text-white bg-blue-600
                   border border-transparent rounded-md hover:bg-blue-700
                   disabled:opacity-50 disabled:cursor-not-allowed
                   flex items-center"
      >
        {isSaving ? (
          <>
            <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            保存中...
          </>
        ) : (
          '保存标注'
        )}
      </button>
    </div>
  );
};

export default FormActions;
