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

/**
 * 转换信息接口 - 与后端同步
 */
export interface ConversionMeta {
  wasConverted: boolean;
  originalFormat: 'standard' | 'minimal' | 'invalid';
  missingFields: string[];
  convertedFields: Array<{
    fieldName: string;
    isDefault: boolean;
    originalValue?: any;
    convertedValue: any;
  }>;
  warnings: string[];
  backupPath?: string;
  timestamp: Date;
  confidence: number;
}

/**
 * 修复方法类型 - 与后端同步
 */
export type RepairMethod = 'jsonrepair' | 'backup' | 'regex' | 'reset' | 'none';

/**
 * 单次修复尝试记录 - 与后端同步
 */
export interface RepairAttempt {
  /** 使用的修复方法 */
  method: RepairMethod;
  /** 是否成功 */
  success: boolean;
  /** 错误信息（如果失败） */
  error?: string;
  /** 尝试时间 */
  timestamp: Date;
  /** 修复的详细信息 */
  details?: string;
}

/**
 * 修复元数据接口 - 与后端同步 (阶段5 JSON语法修复)
 */
export interface RepairMeta {
  /** 是否进行了修复 */
  wasRepaired: boolean;
  /** 最终使用的修复方法 */
  method: RepairMethod;
  /** 所有修复尝试记录 */
  attempts: RepairAttempt[];
  /** 损坏文件保存路径（如果无法修复） */
  corruptedFilePath?: string;
  /** 用户可读的修复消息 */
  message: string;
  /** 修复时间戳 */
  timestamp: Date;
}

interface CaseStore extends CaseState {
  // ===== 转换元数据 =====
  /** 当前病例的转换元数据 (阶段4: 格式兼容性转换) */
  currentConversionMeta: ConversionMeta | null;

  // ===== 修复元数据 =====
  /** 当前病例的修复元数据 (阶段5: JSON语法修复) */
  currentRepairMeta: RepairMeta | null;

  // ===== 病例操作 =====

  /** 加载病例列表 */
  loadCases: (rootPath: string) => Promise<void>;

  /** 选择病例 */
  selectCase: (casePath: string) => Promise<void>;

  /** 创建病例标注 */
  createCaseAnnotation: (request: CreateCaseAnnotationRequest) => Promise<PatientCaseAnnotation>;

  /** 保存病例标注（创建或更新） */
  saveCaseAnnotation: (casePath: string, annotation: PatientCaseAnnotation) => Promise<PatientCaseAnnotation>;

  /** 加载病例标注 */
  loadCaseAnnotation: (casePath: string) => Promise<PatientCaseAnnotation | null>;

  /** 更新病例标注 */
  updateCaseAnnotation: (casePath: string, updates: Partial<UpdateCaseAnnotationRequest>) => Promise<PatientCaseAnnotation>;

  /** 获取病例标注 */
  getCaseAnnotation: (casePath: string) => Promise<PatientCaseAnnotation | null>;

  /** 删除病例标注 */
  deleteCaseAnnotation: (casePath: string) => Promise<void>;

  /** 搜索病例 */
  searchCases: (query: CaseAnnotationQueryParams) => Promise<CaseInfo[]>;

  // ===== 导入导出操作 =====

  /** 导出单个病例标注 */
  exportCaseAnnotation: (casePath: string) => Promise<string>;

  /** 批量导出病例标注 */
  exportCasesJSON: (casePaths?: string[], query?: CaseAnnotationQueryParams) => Promise<string>;

  /** 导入病例标注 */
  importCasesJSON: (jsonData: string, rootPath?: string) => Promise<{ imported: number; skipped: number }>;

  // ===== 统计和备份操作 =====

  /** 获取统计信息 */
  getCaseStats: (rootPath?: string) => Promise<any>;

  /** 创建备份 */
  createBackup: (rootPath?: string) => Promise<string>;

  /** 从备份恢复 */
  restoreBackup: (backupFile: string, rootPath?: string) => Promise<{ restored: number; skipped: number }>;

  /** 清除错误 */
  clearError: () => void;

  /** 清除转换元数据 */
  clearConversionMeta: () => void;

  /** 清除修复元数据 */
  clearRepairMeta: () => void;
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
      currentConversionMeta: null,
      currentRepairMeta: null,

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

      saveCaseAnnotation: async (casePath: string, annotation: PatientCaseAnnotation): Promise<PatientCaseAnnotation> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          // 检查是否已存在标注
          const existingAnnotation = await get().getCaseAnnotation(casePath);

          let savedAnnotation: PatientCaseAnnotation;

          if (existingAnnotation) {
            // 更新现有标注
            savedAnnotation = await window.electronAPI!.updateCaseAnnotation(casePath, annotation);
          } else {
            // 创建新标注
            const request: CreateCaseAnnotationRequest = {
              path: casePath,
              findings: annotation.findings,
              diagnosis: annotation.diagnosis,
              extra_info: annotation.extra_info,
              high_value_images: annotation.high_value_images,
              content: annotation.content,
              annotatedBy: annotation.annotatedBy
            };
            savedAnnotation = await window.electronAPI!.createCaseAnnotation(casePath, request);
          }

          // 更新本地状态
          set((state) => {
            const caseIndex = state.cases.findIndex(c => c.path === casePath);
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
            state.error = error instanceof Error ? error.message : '保存病例标注失败';
          });
          throw error;
        }
      },

      loadCaseAnnotation: async (casePath: string): Promise<PatientCaseAnnotation | null> => {
        try {
          // 使用新的带元数据的API
          const response = await (window as any).electronAPI!.getCaseAnnotationWithMeta(casePath);

          if (response) {
            // 更新转换元数据 (阶段4: 格式兼容性转换)
            if (response.conversionMeta) {
              set((state) => {
                state.currentConversionMeta = response.conversionMeta;
              });
            } else {
              set((state) => {
                state.currentConversionMeta = null;
              });
            }

            // 更新修复元数据 (阶段5: JSON语法修复)
            if (response.repairMeta) {
              set((state) => {
                state.currentRepairMeta = response.repairMeta;
              });
            } else {
              set((state) => {
                state.currentRepairMeta = null;
              });
            }

            return response.annotation;
          }

          // 清除元数据当response为空时
          set((state) => {
            state.currentConversionMeta = null;
            state.currentRepairMeta = null;
          });

          return null;
        } catch (error) {
          console.error('加载病例标注失败:', error);
          // 设置错误状态，让UI可以显示
          set((state) => {
            state.error = error instanceof Error ? error.message : '加载病例标注失败';
          });

          // 保留回退逻辑，但记录原始错误
          try {
            const annotation = await get().getCaseAnnotation(casePath);
            return annotation;
          } catch (fallbackError) {
            console.error('回退加载也失败:', fallbackError);
            return null;
          }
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

      // ===== 导入导出操作 =====

      exportCaseAnnotation: async (casePath: string): Promise<string> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          const jsonData = await (window as any).electronAPI!.exportCaseAnnotation(casePath);

          set((state) => {
            state.isLoading = false;
          });

          return jsonData;
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '导出病例标注失败';
          });
          throw error;
        }
      },

      exportCasesJSON: async (casePaths?: string[], query?: CaseAnnotationQueryParams): Promise<string> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          const jsonData = await (window as any).electronAPI!.exportCasesJSON(casePaths, query);

          set((state) => {
            state.isLoading = false;
          });

          return jsonData;
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '批量导出失败';
          });
          throw error;
        }
      },

      importCasesJSON: async (jsonData: string, rootPath?: string): Promise<{ imported: number; skipped: number }> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          const result = await (window as any).electronAPI!.importCasesJSON(jsonData, rootPath);

          set((state) => {
            state.isLoading = false;
          });

          return result;
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '导入失败';
          });
          throw error;
        }
      },

      // ===== 统计和备份操作 =====

      getCaseStats: async (rootPath?: string): Promise<any> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          const stats = await (window as any).electronAPI!.getCaseStats(rootPath);

          set((state) => {
            state.isLoading = false;
          });

          return stats;
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '获取统计信息失败';
          });
          throw error;
        }
      },

      createBackup: async (rootPath?: string): Promise<string> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          const backupFile = await (window as any).electronAPI!.createBackup(rootPath);

          set((state) => {
            state.isLoading = false;
          });

          return backupFile;
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '创建备份失败';
          });
          throw error;
        }
      },

      restoreBackup: async (backupFile: string, rootPath?: string): Promise<{ restored: number; skipped: number }> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          const result = await (window as any).electronAPI!.restoreBackup(backupFile, rootPath);

          set((state) => {
            state.isLoading = false;
          });

          return result;
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '恢复备份失败';
          });
          throw error;
        }
      },

      clearError: (): void => {
        set((state) => {
          state.error = null;
        });
      },

      clearConversionMeta: (): void => {
        set((state) => {
          state.currentConversionMeta = null;
        });
      },

      clearRepairMeta: (): void => {
        set((state) => {
          state.currentRepairMeta = null;
        });
      },
    }))
  )
);
