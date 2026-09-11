import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAnalysisHistory } from '../hooks/useAnalysisHistory';
import type { DetectionResponse } from '../types';

const { mockApiClient } = vi.hoisted(() => ({
  mockApiClient: {
    get: vi.fn(),
    delete: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('../services/api', () => ({
  default: mockApiClient,
  apiClient: mockApiClient,
}));

const mockDetectionResponse: DetectionResponse = {
  mode: 'single',
  results: [
    {
      model_key: 'v2',
      label: 'Human-Written',
      prob_ai: 0.12,
      prob_human: 0.88,
      ai_percentage: 12,
      num_chunks: 1,
      high_ai_segments: [],
      all_segments: [],
      sha256_hash: 'abc123hash',
    },
  ],
};

describe('useAnalysisHistory Hook', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('initializes with empty history when sessionStorage is empty and server returns no records', async () => {
    mockApiClient.get.mockResolvedValueOnce({ data: { history: [] } });

    const { result } = renderHook(() => useAnalysisHistory());

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.history).toEqual([]);
    expect(mockApiClient.get).toHaveBeenCalledWith('/api/saas/history');
  });

  it('synchronously initializes from sessionStorage when entries exist', () => {
    const localEntries = [
      {
        id: 101,
        timestamp: '2026-09-07T10:00:00.000Z',
        textSnippet: 'Initial test snippet...',
        fullText: 'Initial test snippet full text content',
        response: mockDetectionResponse,
      },
    ];
    sessionStorage.setItem('textscan_history', JSON.stringify(localEntries));
    mockApiClient.get.mockResolvedValueOnce({ data: { history: [] } });

    const { result } = renderHook(() => useAnalysisHistory());

    // Instant synchronous read from sessionStorage
    expect(result.current.history).toHaveLength(1);
    expect(result.current.history[0].id).toBe(101);
  });

  it('fetches history from server on mount and merges with existing local history without duplicates', async () => {
    const localEntries = [
      {
        id: 101,
        timestamp: '2026-09-07T10:00:00.000Z',
        textSnippet: 'Local guest snippet...',
        fullText: 'Local guest snippet content',
        response: mockDetectionResponse,
      },
    ];
    sessionStorage.setItem('textscan_history', JSON.stringify(localEntries));

    const serverDbRecords = [
      {
        id: 202,
        timestamp: '2026-09-07T09:00:00.000Z',
        text_snippet: 'Server scanned text from user history',
        full_text: 'Server scanned text from user history full',
        model_key: 'v2',
        verdict: 'AI-Generated',
        prob_ai: 0.95,
        prob_human: 0.05,
        sha256_hash: 'serverhash456',
      },
    ];
    mockApiClient.get.mockResolvedValueOnce({ data: { history: serverDbRecords } });

    const { result } = renderHook(() => useAnalysisHistory());

    await act(async () => {
      await Promise.resolve();
    });

    // Merged: 101 (local) + 202 (server)
    expect(result.current.history).toHaveLength(2);
    expect(result.current.history.map((h) => h.id)).toContain(101);
    expect(result.current.history.map((h) => h.id)).toContain(202);

    // Also verify updated sessionStorage
    const saved = JSON.parse(sessionStorage.getItem('textscan_history') || '[]');
    expect(saved).toHaveLength(2);
  });

  it('adds a new entry, updates state, and saves to sessionStorage', () => {
    mockApiClient.get.mockResolvedValueOnce({ data: { history: [] } });
    const { result } = renderHook(() => useAnalysisHistory());

    act(() => {
      result.current.addEntry('This is a fresh document for analysis.', mockDetectionResponse);
    });

    expect(result.current.history).toHaveLength(1);
    expect(result.current.history[0].fullText).toBe('This is a fresh document for analysis.');
    expect(result.current.history[0].textSnippet).toBe('This is a fresh document for analysis.');

    const saved = JSON.parse(sessionStorage.getItem('textscan_history') || '[]');
    expect(saved).toHaveLength(1);
    expect(saved[0].fullText).toBe('This is a fresh document for analysis.');
  });

  it('caps history at maximum 10 entries', () => {
    mockApiClient.get.mockResolvedValueOnce({ data: { history: [] } });
    const { result } = renderHook(() => useAnalysisHistory());

    act(() => {
      for (let i = 0; i < 15; i++) {
        result.current.addEntry(`Document index ${i}`, mockDetectionResponse);
      }
    });

    expect(result.current.history).toHaveLength(10);
    // The most recently added entry should be at index 0
    expect(result.current.history[0].fullText).toBe('Document index 14');
  });

  it('clears history, removes from sessionStorage, and invokes backend DELETE endpoint', () => {
    mockApiClient.get.mockResolvedValueOnce({ data: { history: [] } });
    mockApiClient.delete.mockResolvedValueOnce({ data: { message: 'History cleared' } });

    const { result } = renderHook(() => useAnalysisHistory());

    act(() => {
      result.current.addEntry('Document to be cleared', mockDetectionResponse);
    });
    expect(result.current.history).toHaveLength(1);

    act(() => {
      result.current.clearHistory();
    });

    expect(result.current.history).toEqual([]);
    expect(sessionStorage.getItem('textscan_history')).toBeNull();
    expect(mockApiClient.delete).toHaveBeenCalledWith('/api/saas/history');
  });

  it('retains local history when server API request fails on mount', async () => {
    const localEntries = [
      {
        id: 303,
        timestamp: '2026-09-07T10:00:00.000Z',
        textSnippet: 'Resilient guest item...',
        fullText: 'Resilient guest item content',
        response: mockDetectionResponse,
      },
    ];
    sessionStorage.setItem('textscan_history', JSON.stringify(localEntries));
    mockApiClient.get.mockRejectedValueOnce(new Error('Network error'));

    const { result } = renderHook(() => useAnalysisHistory());

    await act(async () => {
      await Promise.resolve();
    });

    // Local item is retained despite network failure
    expect(result.current.history).toHaveLength(1);
    expect(result.current.history[0].id).toBe(303);
  });

  it('truncates texts exceeding 20,000 characters and alerts onToast', () => {
    mockApiClient.get.mockResolvedValueOnce({ data: { history: [] } });
    const mockOnToast = vi.fn();
    const { result } = renderHook(() => useAnalysisHistory({ onToast: mockOnToast }));

    const massiveText = 'A'.repeat(25000);
    act(() => {
      result.current.addEntry(massiveText, mockDetectionResponse);
    });

    expect(result.current.history).toHaveLength(1);
    expect(result.current.history[0].fullText?.length).toBe(20000);
    expect(mockOnToast).toHaveBeenCalledWith(
      expect.stringContaining('truncated to 20,000 characters'),
      'info'
    );
  });
});
