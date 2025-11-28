import { create } from 'zustand';

/**
 * ”(¶¥ã
 */
interface AppState {
  version: string;
  isInitialized: boolean;
  isLoading: boolean;
  errorMessage: string | null;

  // Actions
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  initialize: () => Promise<void>;
}

/**
 * Zustand ”(¶¡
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

      // ÙÌïåû ”(Ë;‘
      await new Promise(resolve => setTimeout(resolve, 500));

      set({ isInitialized: true, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        errorMessage: error instanceof Error ? error.message : 'Ë1%'
      });
    }
  }
}));
