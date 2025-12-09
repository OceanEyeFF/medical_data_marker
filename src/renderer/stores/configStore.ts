/**
 * 配置状态管理
 * 基于Zustand的标注配置状态管理 - 简化版
 */

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type {
  AnnotationConfig,
  ConfigState,
  CreateConfigRequest,
  UpdateConfigRequest,
} from '../../types/textAnnotation';

interface ConfigStore extends ConfigState {
  // ===== 配置CRUD操作 =====

  /** 创建配置 */
  createConfig: (request: CreateConfigRequest) => Promise<AnnotationConfig>;

  /** 更新配置 */
  updateConfig: (id: string, updates: Partial<UpdateConfigRequest>) => Promise<AnnotationConfig>;

  /** 删除配置 */
  deleteConfig: (id: string) => Promise<void>;

  /** 获取配置 */
  getConfig: (id: string) => AnnotationConfig | undefined;

  /** 加载所有配置 */
  loadConfigs: () => Promise<void>;

  /** 选择配置 */
  selectConfig: (id: string | null) => void;

  /** 设置默认配置 */
  setDefaultConfig: (id: string) => Promise<void>;

  /** 清除错误 */
  clearError: () => void;
}

const initialState: ConfigState = {
  configs: [],
  selectedConfigId: null,
  currentConfig: null,
  isLoading: false,
  error: null,
};

/**
 * 配置状态管理Store
 */
export const useConfigStore = create<ConfigStore>()(
  subscribeWithSelector(
    immer((set, get) => ({
      ...initialState,

      // ===== 配置CRUD操作 =====

      createConfig: async (request: CreateConfigRequest): Promise<AnnotationConfig> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          const config: AnnotationConfig = {
            id: `config_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            name: request.name,
            description: request.description || '',
            schema: request.schema,
            version: '1.0.0',
            isDefault: false,
            enabled: true,
            createdAt: new Date(),
            updatedAt: new Date(),
            createdBy: 'current-user',
            tags: [],
          };

          // 保存到主进程
          const savedConfig = await window.electronAPI!.createConfig(request);

          // 更新本地状态
          set((state) => {
            state.configs.push(savedConfig);
            state.isLoading = false;
          });

          return savedConfig;
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '创建配置失败';
          });
          throw error;
        }
      },

      updateConfig: async (id: string, updates: Partial<UpdateConfigRequest>): Promise<AnnotationConfig> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          // 更新到主进程
          const updatedConfig = await window.electronAPI!.updateConfig(id, updates);

          // 更新本地状态
          set((state) => {
            const index = state.configs.findIndex((c: AnnotationConfig) => c.id === id);
            if (index !== -1) {
              state.configs[index] = updatedConfig;
            }
            state.isLoading = false;
          });

          return updatedConfig;
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '更新配置失败';
          });
          throw error;
        }
      },

      deleteConfig: async (id: string): Promise<void> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          // 从主进程删除
          await window.electronAPI!.deleteConfig(id);

          // 更新本地状态
          set((state) => {
            state.configs = state.configs.filter((c: AnnotationConfig) => c.id !== id);
            if (state.selectedConfigId === id) {
              state.selectedConfigId = null;
            }
            state.isLoading = false;
          });
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '删除配置失败';
          });
          throw error;
        }
      },

      getConfig: (id: string): AnnotationConfig | undefined => {
        return get().configs.find(c => c.id === id);
      },

      loadConfigs: async (): Promise<void> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          const configs = await window.electronAPI!.getAllConfigs();

          set((state) => {
            state.configs = configs;
            // 加载配置后更新 currentConfig
            state.currentConfig = state.selectedConfigId
              ? configs.find(c => c.id === state.selectedConfigId) || null
              : null;
            state.isLoading = false;
          });
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '加载配置失败';
          });
        }
      },

      selectConfig: (id: string | null): void => {
        set((state) => {
          state.selectedConfigId = id;
          // 同时更新 currentConfig
          state.currentConfig = id ? state.configs.find(c => c.id === id) || null : null;
        });
      },

      setDefaultConfig: async (id: string): Promise<void> => {
        try {
          set((state) => {
            state.isLoading = true;
            state.error = null;
          });

          // 设置默认配置
          await window.electronAPI!.setDefaultConfig(id);

          // 更新本地状态
          set((state) => {
            state.configs.forEach((config: AnnotationConfig) => {
              config.isDefault = config.id === id;
            });
            state.selectedConfigId = id;
            state.currentConfig = state.configs.find(c => c.id === id) || null;
            state.isLoading = false;
          });
        } catch (error) {
          set((state) => {
            state.isLoading = false;
            state.error = error instanceof Error ? error.message : '设置默认配置失败';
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
