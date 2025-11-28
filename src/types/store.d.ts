/**
 * ¶¡øs{‹šI
 */

/**
 * ”(¶¥ã
 */
export interface AppState {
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
 * Zustand¶{‹
 */
export type AppStore = AppState;
