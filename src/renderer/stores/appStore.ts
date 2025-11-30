import { create } from 'zustand';

/**
 * 应用状态管理
 * 使用Zustand管理应用级别的状态
 */
interface AppState {
  version: string;
  isInitialized: boolean;
  isLoading: boolean;
  errorMessage: string | null;

  // 操作方法
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  initialize: () => Promise<void>;
}

/**
 * Zustand 应用状态存储
 */
export const useAppStore = create<AppState>((set) => ({
  version: '1.0.0',
  isInitialized: false,
  isLoading: false,
  errorMessage: null,

  setLoading: (loading: boolean) => set({ isLoading: loading }),

  setError: (error: string | null) => set({ errorMessage: error }),

  initialize: async () => {
    try {
      set({ isLoading: true, errorMessage: null });

      // 初始化应用数据
      await new Promise(resolve => setTimeout(resolve, 500));

      set({ isInitialized: true, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        errorMessage: error instanceof Error ? error.message : '初始化失败'
      });
    }
  }
}));
