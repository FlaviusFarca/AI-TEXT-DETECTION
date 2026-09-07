import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { ApiKeysModal } from "../components/saas/ApiKeysModal";
import { apiClient } from "../services/api";

vi.mock("../services/api", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

describe("ApiKeysModal Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not render when isOpen is false", () => {
    const { container } = render(
      <ApiKeysModal isOpen={false} onClose={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders keys list fetched from backend", async () => {
    (apiClient.get as any).mockResolvedValueOnce({
      data: {
        keys: [
          {
            id: "key-1",
            name: "Production Pipeline",
            key: "sk_live_1234567890abcdef",
            created_at: "2026-03-01T10:00:00Z",
            last_used: "2026-03-05T12:00:00Z",
          },
        ],
      },
    });

    render(<ApiKeysModal isOpen={true} onClose={vi.fn()} />);

    expect(screen.getByText("Developer API & Webhooks")).toBeDefined();
    await waitFor(() => {
      expect(screen.getByText("Production Pipeline")).toBeDefined();
    });
  });

  it("creates a new API key when submitted", async () => {
    (apiClient.get as any).mockResolvedValueOnce({
      data: { keys: [] },
    });
    (apiClient.post as any).mockResolvedValueOnce({
      data: {
        id: "key-new",
        name: "Test Runner Key",
        key: "sk_live_newkey999",
        created_at: "2026-03-07T12:00:00Z",
        last_used: "Never",
      },
    });

    const onToast = vi.fn();
    render(<ApiKeysModal isOpen={true} onClose={vi.fn()} onToast={onToast} />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText("Key name (e.g. Moodle LMS Connector)")).toBeDefined();
    });

    const input = screen.getByPlaceholderText("Key name (e.g. Moodle LMS Connector)");
    fireEvent.change(input, { target: { value: "Test Runner Key" } });

    const createBtn = screen.getByText("Generate Key");
    fireEvent.click(createBtn);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        "/api/saas/keys",
        { name: "Test Runner Key" }
      );
      expect(onToast).toHaveBeenCalledWith("New secret API key generated.", "success");
      expect(screen.getByText("Test Runner Key")).toBeDefined();
    });
  });

  it("switches to Quickstart Code Examples documentation tab", async () => {
    (apiClient.get as any).mockResolvedValueOnce({
      data: { keys: [] },
    });

    render(<ApiKeysModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.queryByText("Loading secret API keys...")).toBeNull();
    });

    const docsTabBtn = screen.getByText("Quickstart Code Examples");
    fireEvent.click(docsTabBtn);

    expect(screen.getByText("cURL Request")).toBeDefined();
    expect(screen.getByText("Python (requests)")).toBeDefined();
  });
});
