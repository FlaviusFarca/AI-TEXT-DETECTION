import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAuth, AuthProvider } from '../hooks/useAuth';
import { apiClient } from '../services/api';

vi.mock('../services/api', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
  extractErrorMessage: vi.fn((err: unknown) => (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Authentication error'),
}));

describe('useAuth Hook (httpOnly Cookie Flow)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('throws an error when used outside AuthProvider', () => {
    // Suppress React boundary console error in test output
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useAuth())).toThrow(
      'useAuth must be used within an AuthProvider'
    );
    consoleSpy.mockRestore();
  });

  it('starts unauthenticated when /api/auth/me fails or returns null', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('Unauthorized'));
    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.isLoading).toBe(false);
  });

  it('loads authenticated user on mount via httpOnly cookie', async () => {
    const mockUser = {
      id: 1,
      email: 'researcher@textscan.ai',
      full_name: 'Dr. Researcher',
      plan: 'Pro Researcher',
      words_used: 100,
      words_limit: 50000,
    };
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockUser });

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

    await act(async () => {
      await Promise.resolve();
    });

    expect(apiClient.get).toHaveBeenCalledWith('/api/auth/me');
    expect(result.current.user).toEqual(mockUser);
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.isLoading).toBe(false);
  });

  it('logs in successfully and does not store token in localStorage', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('No session'));
    const mockUser = {
      id: 2,
      email: 'alex@domain.com',
      full_name: 'Alex Doe',
      plan: 'Free Tier',
      words_used: 200,
      words_limit: 5000,
    };
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        message: 'Login successful',
        user: mockUser,
      },
    });

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

    let success = false;
    await act(async () => {
      success = await result.current.login('alex@domain.com', 'SecurePass123!');
    });

    expect(success).toBe(true);
    expect(apiClient.post).toHaveBeenCalledWith('/api/auth/login', {
      email: 'alex@domain.com',
      password: 'SecurePass123!',
    });
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user?.email).toBe('alex@domain.com');
    // Ensure localStorage is never written to (token is stored securely in httpOnly cookie)
    expect(localStorage.getItem('textscan_jwt_token')).toBeNull();
  });

  it('handles login failure and exposes authError', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('No session'));
    vi.mocked(apiClient.post).mockRejectedValueOnce({
      response: { data: { detail: 'Invalid credentials' } },
    });

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

    let success = false;
    await act(async () => {
      success = await result.current.login('wrong@textscan.ai', 'wrongpass');
    });

    expect(success).toBe(false);
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.authError).toBe('Invalid credentials');
  });

  it('clears state on logout and calls /api/auth/logout', async () => {
    const mockUser = {
      id: 1,
      email: 'user@test.com',
      full_name: 'User',
      plan: 'Free Tier',
      words_used: 0,
      words_limit: 5000,
    };
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockUser });
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { message: 'Logged out' } });

    const { result } = renderHook(() => useAuth(), { wrapper: AuthProvider });

    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      await result.current.logout();
    });

    expect(apiClient.post).toHaveBeenCalledWith('/api/auth/logout');
    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(localStorage.getItem('textscan_jwt_token')).toBeNull();
  });
});
