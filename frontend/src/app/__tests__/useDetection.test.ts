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
    extractErrorMessage: vi.fn((err: any) => err.message || "Error occurred"),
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

    (apiClient.post as any).mockResolvedValueOnce({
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
      useDetection({ onScanComplete, onShowToast })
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
});
