import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBatchDetection } from '../hooks/useBatchDetection';

describe('useBatchDetection Hook', () => {
  it('initializes with empty loadedFiles and zero progress', () => {
    const { result } = renderHook(() => useBatchDetection({ selectedModels: ['v2'] }));
    expect(result.current.loadedFiles).toHaveLength(0);
    expect(result.current.selectedFileIndices).toHaveLength(0);
    expect(result.current.batchProgress).toBe(0);
    expect(result.current.batchLoading).toBe(false);
  });

  it('updates batch threshold and selected indices', () => {
    const { result } = renderHook(() => useBatchDetection({ selectedModels: ['v2'] }));

    act(() => {
      result.current.setBatchThreshold(70);
    });
    expect(result.current.batchThreshold).toBe(70);

    act(() => {
      result.current.setSelectedFileIndices([0, 1, 2]);
    });
    expect(result.current.selectedFileIndices).toEqual([0, 1, 2]);
  });

  it('removes file and shifts subsequent indices', () => {
    const { result } = renderHook(() => useBatchDetection({ selectedModels: ['v2'] }));

    act(() => {
      result.current.setSelectedFileIndices([0, 1, 2]);
    });

    act(() => {
      result.current.handleRemoveFile(1);
    });

    // Index 1 was removed; previous 2 should now be index 1
    expect(result.current.selectedFileIndices).toEqual([0, 1]);
  });
});
