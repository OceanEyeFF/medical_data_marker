/**
 * 标注状态管理
 * 基于Zustand的文本标注状态管理 - 简化版
 */

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type {
  TextAnnotation,
  AnnotationState,
  CreateAnnotationRequest,
  UpdateAnnotationRequest,
} from '../../types/textAnnotation';

interface AnnotationStore extends AnnotationState {
  // ===== 标注CRUD操作 =====

  /** 创建标注 */
  createAnnotation: (request: CreateAnnotationRequest) => Promise<TextAnnotation>;

  /** 更新标注 */
  updateAnnotation: (id: string, updates: Partial<UpdateAnnotationRequest>) => Promise<TextAnnotation>;

  /** 删除标注 */
  deleteAnnotation: (id: string) => Promise<void>;

  /** 获取标注 */
  getAnnotation: (id: string) => TextAnnotation | undefined;

  /** 获取图像的所有标注 */
  getAnnotationsByImage: (imagePath: string) => TextAnnotation[];

  /** 加载所有标注 */
  loadAnnotations: () => Promise<void>;

  /** 选择标注 */
  selectAnnotation: (id: string | null) => void;

  /** 清除错误 */
  clearError: () => void;
}

const initialState: AnnotationState = {
  annotations: [],
  selectedAnnotationId: null,
  currentConfigId: null,
  isLoading: false,
  error: null,
};

/**
 * 标注状态管理Store
 */
export const useAnnotationStore = create<AnnotationStore>()(
  subscribeWithSelector(
    immer((set, get) => ({
      ...initialState,

      // ===== 标注CRUD操作 =====

      createAnnotation: async (request: CreateAnnotationRequest): Promise<TextAnnotation> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          // 生成标注ID
          const annotationId = window.electronAPI?.generateId?.() ||
            `annotation_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

          const annotation: TextAnnotation = {
            id: annotationId,
            imagePath: request.imagePath,
            imageFileName: request.imagePath.split('/').pop() || '',
            title: request.title || '未命名标注',
            content: request.content || {},
            configId: request.configId,
            tags: request.tags || [],
            visible: true,
            locked: false,
            createdAt: new Date(),
            updatedAt: new Date(),
            createdBy: 'current-user',
            status: 'active',
          };

          // 保存到主进程
          const savedAnnotation = await window.electronAPI!.createAnnotation(request);

          // 更新本地状态
          set((state) => {
            state.annotations.push(savedAnnotation);
            state.isLoading = false;
          });

          return savedAnnotation;
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '创建标注失败';
          });
          throw error;
        }
      },

      updateAnnotation: async (id: string, updates: Partial<UpdateAnnotationRequest>): Promise<TextAnnotation> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          // 更新到主进程
          const updatedAnnotation = await window.electronAPI!.updateAnnotation(id, updates);

          // 更新本地状态
          set((state) => {
            const index = state.annotations.findIndex((a: TextAnnotation) => a.id === id);
            if (index !== -1) {
              state.annotations[index] = updatedAnnotation;
            }
            state.isLoading = false;
          });

          return updatedAnnotation;
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '更新标注失败';
          });
          throw error;
        }
      },

      deleteAnnotation: async (id: string): Promise<void> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          // 从主进程删除
          await window.electronAPI!.deleteAnnotation(id);

          // 更新本地状态
          set((state) => {
            state.annotations = state.annotations.filter((a: TextAnnotation) => a.id !== id);
            if (state.selectedAnnotationId === id) {
              state.selectedAnnotationId = null;
            }
            state.isLoading = false;
          });
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '删除标注失败';
          });
          throw error;
        }
      },

      getAnnotation: (id: string): TextAnnotation | undefined => {
        return get().annotations.find(a => a.id === id);
      },

      getAnnotationsByImage: (imagePath: string): TextAnnotation[] => {
        return get().annotations.filter(a => a.imagePath === imagePath);
      },

      loadAnnotations: async (): Promise<void> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          const annotations = await window.electronAPI!.getAllAnnotations();

          set((state) => {
            state.annotations = annotations;
            state.isLoading = false;
          });
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '加载标注失败';
          });
        }
      },

      selectAnnotation: (id: string | null): void => {
        set((state) => {
          state.selectedAnnotationId = id;
        });
      },

      clearError: (): void => {
        set((state) => {
          state.error = null;
        });
      },
    }))
  )
);
