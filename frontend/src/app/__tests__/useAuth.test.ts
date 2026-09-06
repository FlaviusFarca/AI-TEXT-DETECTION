import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAuth } from '../hooks/useAuth';
import { apiClient } from '../services/api';

vi.mock('../services/api', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
  extractErrorMessage: vi.fn((err: any) => err?.response?.data?.detail || 'Authentication error'),
}));

describe('useAuth Hook', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('starts with unauthenticated state when no token in localStorage', () => {
    const { result } = renderHook(() => useAuth());
    expect(result.current.user).toBeNull();
    expect(result.current.token).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('logs in successfully and persists token', async () => {
    const mockUser = {
      id: 1,
      email: 'researcher@textscan.ai',
      full_name: 'Dr. Researcher',
      plan: 'Pro Researcher',
      words_used: 100,
      words_limit: 50000,
    };
    (apiClient.post as any).mockResolvedValueOnce({
      data: {
        access_token: 'fake-jwt-token-123',
        user: mockUser,
      },
    });

    const { result } = renderHook(() => useAuth());

    let success = false;
    await act(async () => {
      success = await result.current.login('researcher@textscan.ai', 'SecretPass123!');
    });

    expect(success).toBe(true);
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user?.email).toBe('researcher@textscan.ai');
    expect(result.current.token).toBe('fake-jwt-token-123');
    expect(localStorage.getItem('textscan_jwt_token')).toBe('fake-jwt-token-123');
  });

  it('handles login failure and exposes authError', async () => {
    (apiClient.post as any).mockRejectedValueOnce({
      response: { data: { detail: 'Invalid credentials' } },
    });

    const { result } = renderHook(() => useAuth());

    let success = false;
    await act(async () => {
      success = await result.current.login('wrong@textscan.ai', 'wrongpass');
    });

    expect(success).toBe(false);
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.authError).toBe('Invalid credentials');
  });

  it('clears state on logout', async () => {
    (apiClient.get as any).mockResolvedValueOnce({ data: { email: 'user@test.com' } });
    localStorage.setItem('textscan_jwt_token', 'test-token');
    const { result } = renderHook(() => useAuth());

    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      result.current.logout();
    });

    expect(result.current.user).toBeNull();
    expect(result.current.token).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(localStorage.getItem('textscan_jwt_token')).toBeNull();
  });
});
