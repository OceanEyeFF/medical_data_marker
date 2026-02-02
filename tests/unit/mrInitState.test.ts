import { describe, expect, it } from 'vitest';
import {
  createMrInitState,
  getMrInitRetryDelayMs,
  getMrInitTimeoutMs,
  getNextMrInitLevel,
  markMrInitFailure,
  markMrInitSuccess,
  markMrInitTimeout,
  resetMrInitState,
  startMrInitAttempt
} from '../../src/renderer/utils/mrInitState';

describe('mrInitState 降级与重试逻辑', () => {
  it('创建与重置状态应回到full/idle', () => {
    const state = createMrInitState();
    expect(state.level).toBe('full');
    expect(state.phase).toBe('idle');
    expect(state.attempt).toBe(0);

    const resetState = resetMrInitState();
    expect(resetState).toEqual(state);
  });

  it('启动初始化会进入pending并递增尝试次数', () => {
    const state = createMrInitState();
    const startedAt = 1234;
    const pending = startMrInitAttempt(state, startedAt);

    expect(pending.phase).toBe('pending');
    expect(pending.attempt).toBe(1);
    expect(pending.startedAt).toBe(startedAt);
    expect(pending.lastError).toBeUndefined();
  });

  it('成功标记应进入ready阶段', () => {
    const pending = startMrInitAttempt(createMrInitState(), 100);
    const ready = markMrInitSuccess(pending);
    expect(ready.phase).toBe('ready');
    expect(ready.level).toBe('full');
  });

  it('超时应触发降级链路', () => {
    const fullState = startMrInitAttempt(createMrInitState(), 0);
    const lazyState = markMrInitTimeout(fullState);
    expect(lazyState.level).toBe('lazy');

    const minimalState = markMrInitTimeout({ ...lazyState, phase: 'pending' });
    expect(minimalState.level).toBe('minimal');

    const errorState = markMrInitTimeout({ ...minimalState, phase: 'pending' });
    expect(errorState.level).toBe('error');
    expect(errorState.phase).toBe('error');
  });

  it('失败应记录错误并触发降级', () => {
    const error = new Error('decoder fail');
    const fullState = startMrInitAttempt(createMrInitState(), 0);
    const lazyState = markMrInitFailure(fullState, error);

    expect(lazyState.level).toBe('lazy');
    expect(lazyState.phase).toBe('idle');
    expect(lazyState.lastError).toBe('decoder fail');

    const minimalState = markMrInitFailure({ ...lazyState, phase: 'pending' }, error);
    expect(minimalState.level).toBe('minimal');

    const errorState = markMrInitFailure({ ...minimalState, phase: 'pending' }, error);
    expect(errorState.level).toBe('error');
    expect(errorState.phase).toBe('error');
  });

  it('降级顺序应符合预期', () => {
    expect(getNextMrInitLevel('full')).toBe('lazy');
    expect(getNextMrInitLevel('lazy')).toBe('minimal');
    expect(getNextMrInitLevel('minimal')).toBe('error');
    expect(getNextMrInitLevel('error')).toBe('error');
  });

  it('重试退避应翻倍并受上限约束', () => {
    expect(getMrInitRetryDelayMs(0)).toBe(200);
    expect(getMrInitRetryDelayMs(1)).toBe(200);
    expect(getMrInitRetryDelayMs(2)).toBe(400);
    expect(getMrInitRetryDelayMs(3)).toBe(800);
    expect(getMrInitRetryDelayMs(10)).toBe(5000);
  });

  it('超时阈值应随降级级别递增', () => {
    expect(getMrInitTimeoutMs('full')).toBeLessThan(getMrInitTimeoutMs('lazy'));
    expect(getMrInitTimeoutMs('lazy')).toBeLessThan(getMrInitTimeoutMs('minimal'));
    expect(getMrInitTimeoutMs('error')).toBe(0);
  });
});
