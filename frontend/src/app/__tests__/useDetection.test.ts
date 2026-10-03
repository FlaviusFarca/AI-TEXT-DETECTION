import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useDetection } from "../hooks/useDetection";
import { apiClient } from "../services/api";

vi.mock("../services/api", () => {
  return {
    apiClient: {
      post: vi.fn(),
      get: vi.fn(),
    },
    extractErrorMessage: vi.fn((err: unknown) => (err as { message?: string })?.message || "Error occurred"),
  };
});

describe("useDetection Hook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("initializes with clean default state", () => {
    const { result } = renderHook(() => useDetection());
    expect(result.current.text).toBe("");
    expect(result.current.selectedModels).toEqual(["v2"]);
    expect(result.current.threshold).toBe(50);
    expect(result.current.results).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe(null);
  });

  it("resets state when handleClear is invoked", () => {
    const { result } = renderHook(() => useDetection());
    act(() => {
      result.current.setText("Some sample text");
    });
    expect(result.current.text).toBe("Some sample text");

    act(() => {
      result.current.handleClear();
    });
    expect(result.current.text).toBe("");
    expect(result.current.results).toEqual([]);
    expect(result.current.error).toBe(null);
  });

  it("handles successful detection and invokes callback", async () => {
    const onScanComplete = vi.fn();
    const onShowToast = vi.fn();

    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        results: [
          {
            model: "RoBERTa v2",
            model_key: "v2",
            prob_ai: 88.4,
            prob_human: 11.6,
            label: "AI-Generated",
          },
        ],
        mode: "single",
        sha256_hash: "abc123hash",
      },
    });

    const { result } = renderHook(() =>
      useDetection({ onScanComplete, onShowToast, preferBackgroundPolling: false })
    );

    act(() => {
      result.current.setText("This is an in-depth forensic test text for evaluation.");
    });

    await act(async () => {
      await result.current.handleDetect();
    });

    expect(apiClient.post).toHaveBeenCalledWith(
      "/api/detect",
      expect.objectContaining({
        text: "This is an in-depth forensic test text for evaluation.",
        models: ["v2"],
        threshold: 0.5,
      })
    );
    expect(result.current.results.length).toBe(1);
    expect(result.current.results[0].prob_ai).toBe(88.4);
    expect(onScanComplete).toHaveBeenCalledTimes(1);
    expect(onShowToast).toHaveBeenCalledWith("Forensic analysis completed.", "success");
  });

  it("polls /api/tasks/{taskId} and tracks real progress when background task polling is triggered", async () => {
    const onScanComplete = vi.fn();
    const onShowToast = vi.fn();

    // 1. Initial task creation response
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        task_id: "test-task-uuid-123",
        status: "queued",
        progress: 15,
        poll_url: "/api/tasks/test-task-uuid-123",
      },
    });

    // 2. First poll: processing with 65% progress
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        task_id: "test-task-uuid-123",
        status: "processing",
        progress: 65,
      },
    });

    // 3. Second poll: completed with 100% progress and results
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        task_id: "test-task-uuid-123",
        status: "completed",
        progress: 100,
        result: {
          results: [
            {
              model: "RoBERTa v2",
              model_key: "v2",
              prob_ai: 94.2,
              prob_human: 5.8,
              label: "AI-Generated",
            },
          ],
          mode: "single",
          sha256_hash: "tasksha256xyz",
        },
      },
    });

    const { result } = renderHook(() =>
      useDetection({ onScanComplete, onShowToast, preferBackgroundPolling: true })
    );

    act(() => {
      result.current.setText("Long research document to test background task worker polling.");
    });

    await act(async () => {
      await result.current.handleDetect();
    });

    expect(apiClient.post).toHaveBeenCalledWith(
      "/api/tasks/detect",
      expect.objectContaining({
        text: "Long research document to test background task worker polling.",
        models: ["v2"],
        threshold: 0.5,
      })
    );
    expect(apiClient.get).toHaveBeenCalledWith("/api/tasks/test-task-uuid-123");
    expect(result.current.results.length).toBe(1);
    expect(result.current.results[0].prob_ai).toBe(94.2);
    expect(result.current.sha256Hash).toBe("tasksha256xyz");
    expect(onScanComplete).toHaveBeenCalledTimes(1);
  });

  it("displays offline warning if navigator.onLine is false", async () => {
    const onShowToast = vi.fn();
    const originalOnLine = navigator.onLine;
    Object.defineProperty(navigator, "onLine", {
      value: false,
      configurable: true,
    });

    const { result } = renderHook(() => useDetection({ onShowToast }));

    act(() => {
      result.current.setText("Some text while offline");
    });

    await act(async () => {
      await result.current.handleDetect();
    });

    expect(result.current.error).toContain("No internet connection");
    expect(onShowToast).toHaveBeenCalledWith(
      expect.stringContaining("No internet connection"),
      "error"
    );
    expect(apiClient.post).not.toHaveBeenCalled();

    Object.defineProperty(navigator, "onLine", {
      value: originalOnLine,
      configurable: true,
    });
  });
});
