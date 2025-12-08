/**
 * 病例状态管理
 * 基于Zustand的病例级标注状态管理
 */

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type {
  PatientCaseAnnotation,
  CaseInfo,
  CaseState,
  CreateCaseAnnotationRequest,
  UpdateCaseAnnotationRequest,
  CaseAnnotationQueryParams,
} from '../../types/textAnnotation';

interface CaseStore extends CaseState {
  // ===== 病例操作 =====

  /** 加载病例列表 */
  loadCases: (rootPath: string) => Promise<void>;

  /** 选择病例 */
  selectCase: (casePath: string) => Promise<void>;

  /** 创建病例标注 */
  createCaseAnnotation: (request: CreateCaseAnnotationRequest) => Promise<PatientCaseAnnotation>;

  /** 更新病例标注 */
  updateCaseAnnotation: (casePath: string, updates: Partial<UpdateCaseAnnotationRequest>) => Promise<PatientCaseAnnotation>;

  /** 获取病例标注 */
  getCaseAnnotation: (casePath: string) => Promise<PatientCaseAnnotation | null>;

  /** 删除病例标注 */
  deleteCaseAnnotation: (casePath: string) => Promise<void>;

  /** 搜索病例 */
  searchCases: (query: CaseAnnotationQueryParams) => Promise<CaseInfo[]>;

  /** 清除错误 */
  clearError: () => void;
}

const initialState: CaseState = {
  cases: [],
  selectedCasePath: null,
  currentCaseAnnotation: null,
  isLoading: false,
  error: null,
};

/**
 * 病例状态管理Store
 */
export const useCaseStore = create<CaseStore>()(
  subscribeWithSelector(
    immer((set, get) => ({
      ...initialState,

      // ===== 病例操作 =====

      loadCases: async (rootPath: string): Promise<void> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          // 调用IPC获取病例列表
          const cases = await window.electronAPI!.scanCases(rootPath);

          set((state) => {
            state.cases = cases;
            state.isLoading = false;
          });
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '加载病例列表失败';
          });
          throw error;
        }
      },

      selectCase: async (casePath: string): Promise<void> => {
        try {
          set((state) => {
            state.selectedCasePath = casePath;
            state.error = null;
          });

          // 获取病例标注
          const annotation = await get().getCaseAnnotation(casePath);

          set((state) => {
            state.currentCaseAnnotation = annotation;
          });
        } catch (error) {
          set((state) => {
            state.error = error instanceof Error ? error.message : '选择病例失败';
          });
          throw error;
        }
      },

      createCaseAnnotation: async (request: CreateCaseAnnotationRequest): Promise<PatientCaseAnnotation> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          // 生成标注ID
          const annotationId = window.electronAPI?.generateId?.() ||
            `case_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

          const annotation: PatientCaseAnnotation = {
            id: annotationId,
            path: request.path,
            findings: request.findings,
            diagnosis: request.diagnosis,
            extra_info: request.extra_info || [],
            high_value_images: request.high_value_images || [],
            content: request.content || {},
            createdAt: new Date(),
            updatedAt: new Date(),
            annotatedBy: request.annotatedBy || 'current-user',
          };

          // 保存到主进程
          const savedAnnotation = await window.electronAPI!.createCaseAnnotation(request.path, request);

          // 更新本地状态
          set((state) => {
            const caseIndex = state.cases.findIndex(c => c.path === request.path);
            if (caseIndex !== -1) {
              state.cases[caseIndex].hasAnnotation = true;
            }
            state.currentCaseAnnotation = savedAnnotation;
            state.isLoading = false;
          });

          return savedAnnotation;
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '创建病例标注失败';
          });
          throw error;
        }
      },

      updateCaseAnnotation: async (casePath: string, updates: Partial<UpdateCaseAnnotationRequest>): Promise<PatientCaseAnnotation> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          // 更新到主进程
          const updatedAnnotation = await window.electronAPI!.updateCaseAnnotation(casePath, updates);

          // 更新本地状态
          set((state) => {
            if (state.currentCaseAnnotation && state.currentCaseAnnotation.path === casePath) {
              state.currentCaseAnnotation = updatedAnnotation;
            }
            state.isLoading = false;
          });

          return updatedAnnotation;
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '更新病例标注失败';
          });
          throw error;
        }
      },

      getCaseAnnotation: async (casePath: string): Promise<PatientCaseAnnotation | null> => {
        try {
          const annotation = await window.electronAPI!.getCaseAnnotation(casePath);
          return annotation;
        } catch (error) {
          console.error('获取病例标注失败:', error);
          return null;
        }
      },

      deleteCaseAnnotation: async (casePath: string): Promise<void> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          // 从主进程删除
          await window.electronAPI!.deleteCaseAnnotation(casePath);

          // 更新本地状态
          set((state) => {
            const caseIndex = state.cases.findIndex(c => c.path === casePath);
            if (caseIndex !== -1) {
              state.cases[caseIndex].hasAnnotation = false;
            }
            if (state.selectedCasePath === casePath) {
              state.currentCaseAnnotation = null;
            }
            state.isLoading = false;
          });
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '删除病例标注失败';
          });
          throw error;
        }
      },

      searchCases: async (query: CaseAnnotationQueryParams): Promise<CaseInfo[]> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          const results = await window.electronAPI!.searchCaseAnnotations(query);

          set((state) => {
            state.isLoading = false;
          });

          return results;
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '搜索病例失败';
          });
          throw error;
        }
      },

      clearError: (): void => {
        set((state) => {
          state.error = null;
        });
      },
    }))
  )
);
