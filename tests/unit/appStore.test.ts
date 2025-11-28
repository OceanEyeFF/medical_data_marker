import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAppStore } from '../../src/renderer/stores/appStore';

describe('AppStore', () => {
  it('应该正确初始化状态', () => {
    const { result } = renderHook(() => useAppStore());

    expect(result.current.version).toBe('1.0.0');
    expect(result.current.isInitialized).toBe(false);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.errorMessage).toBeNull();
  });

  it('应该正确设置加载状态', () => {
    const { result } = renderHook(() => useAppStore());

    act(() => {
      result.current.setLoading(true);
    });

    expect(result.current.isLoading).toBe(true);
  });

  it('应该正确设置错误信息', () => {
    const { result } = renderHook(() => useAppStore());

    act(() => {
      result.current.setError('测试错误');
    });

    expect(result.current.errorMessage).toBe('测试错误');
  });
});
