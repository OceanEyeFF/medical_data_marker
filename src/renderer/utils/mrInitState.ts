export type MrInitLevel = 'full' | 'lazy' | 'minimal' | 'error';
export type MrInitPhase = 'idle' | 'pending' | 'ready' | 'error';

export interface MrInitState {
  level: MrInitLevel;
  phase: MrInitPhase;
  attempt: number;
  startedAt?: number;
  lastError?: string;
}

const MR_INIT_TIMEOUT_MS: Record<MrInitLevel, number> = {
  full: 1200,
  lazy: 2500,
  minimal: 4000,
  error: 0
};

const MR_INIT_RETRY_BASE_MS = 200;
const MR_INIT_RETRY_MAX_MS = 5000;

export function createMrInitState(): MrInitState {
  return {
    level: 'full',
    phase: 'idle',
    attempt: 0
  };
}

export function resetMrInitState(): MrInitState {
  return createMrInitState();
}

export function startMrInitAttempt(state: MrInitState, startedAt: number = Date.now()): MrInitState {
  return {
    ...state,
    phase: 'pending',
    attempt: state.attempt + 1,
    startedAt,
    lastError: undefined
  };
}

export function markMrInitSuccess(state: MrInitState): MrInitState {
  return {
    ...state,
    phase: 'ready'
  };
}

export function markMrInitTimeout(state: MrInitState): MrInitState {
  const nextLevel = getNextMrInitLevel(state.level);
  return {
    ...state,
    level: nextLevel,
    phase: nextLevel === 'error' ? 'error' : state.phase
  };
}

export function markMrInitFailure(state: MrInitState, error: Error): MrInitState {
  const nextLevel = getNextMrInitLevel(state.level);
  return {
    ...state,
    level: nextLevel,
    phase: nextLevel === 'error' ? 'error' : 'idle',
    lastError: error.message
  };
}

export function getNextMrInitLevel(level: MrInitLevel): MrInitLevel {
  switch (level) {
    case 'full':
      return 'lazy';
    case 'lazy':
      return 'minimal';
    case 'minimal':
      return 'error';
    default:
      return 'error';
  }
}

export function getMrInitTimeoutMs(level: MrInitLevel): number {
  return MR_INIT_TIMEOUT_MS[level];
}

export function getMrInitRetryDelayMs(attempt: number): number {
  const normalizedAttempt = Math.max(1, attempt);
  return Math.min(MR_INIT_RETRY_MAX_MS, MR_INIT_RETRY_BASE_MS * 2 ** (normalizedAttempt - 1));
}
