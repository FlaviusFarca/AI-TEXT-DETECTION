import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { FileUploadTab } from "../components/file-tab/FileUploadTab";
import type { LoadedFile, BatchResult } from "../types";

describe("FileUploadTab Component", () => {
  const defaultProps = {
    loadedFiles: [] as LoadedFile[],
    selectedFileIndices: [] as number[],
    setSelectedFileIndices: vi.fn(),
    selectedModels: ["v2"],
    setSelectedModels: vi.fn(),
    batchThreshold: 50,
    setBatchThreshold: vi.fn(),
    batchLoading: false,
    batchProgress: 0,
    batchResults: [] as BatchResult[],
    onFileUpload: vi.fn(),
    onRemoveFile: vi.fn(),
    onBatchDetect: vi.fn(),
    onClearBatch: vi.fn(),
    onExportTXT: vi.fn(),
    onExportCSV: vi.fn(),
    onDownloadPDF: vi.fn(),
  };

  it("renders dropzone and processing parameters when no files are loaded", () => {
    render(<FileUploadTab {...defaultProps} />);

    expect(screen.getByRole("tabpanel", { name: "" })).toBeDefined();
    expect(screen.getByText("Drag & Drop files here")).toBeDefined();
    expect(screen.getByText("Batch Ingestion & Processing Parameters")).toBeDefined();
    expect(screen.getByLabelText("Upload documents for batch evaluation")).toBeDefined();
  });

  it("renders file queue when loaded files exist and handles file removal", () => {
    const mockFiles: LoadedFile[] = [
      { filename: "essay.pdf", text: "Some academic essay content", char_count: 120 },
      { filename: "notes.txt", text: "Meeting notes", char_count: 50 },
    ];

    const onRemoveFile = vi.fn();

    render(
      <FileUploadTab
        {...defaultProps}
        loadedFiles={mockFiles}
        selectedFileIndices={[0, 1]}
        onRemoveFile={onRemoveFile}
      />
    );

    expect(screen.getByText("essay.pdf")).toBeDefined();
    expect(screen.getByText("notes.txt")).toBeDefined();
    expect(screen.getByText("2 file(s) loaded — select which to analyze:")).toBeDefined();

    const removeButtons = screen.getAllByTitle("Remove file");
    expect(removeButtons).toHaveLength(2);
    fireEvent.click(removeButtons[0]);
    expect(onRemoveFile).toHaveBeenCalledWith(0);
  });

  it("triggers batch detection on click", () => {
    const mockFiles: LoadedFile[] = [
      { filename: "report.docx", text: "Quarterly assessment", char_count: 500 },
    ];
    const onBatchDetect = vi.fn();

    render(
      <FileUploadTab
        {...defaultProps}
        loadedFiles={mockFiles}
        selectedFileIndices={[0]}
        onBatchDetect={onBatchDetect}
      />
    );

    const detectButton = screen.getByText("Detect (1 file selected)");
    fireEvent.click(detectButton);
    expect(onBatchDetect).toHaveBeenCalledTimes(1);
  });

  it("renders batch results and export triggers when results are present", () => {
    const mockResults: BatchResult[] = [
      {
        source_filename: "essay.pdf",
        model: "RoBERTa v2",
        model_key: "v2",
        label: "AI-Generated",
        ai_percentage: 92,
        prob_ai: 92.4,
        prob_human: 7.6,
        num_chunks: 3,
        high_ai_segments: [],
      },
    ];

    const onExportTXT = vi.fn();
    const onExportCSV = vi.fn();

    render(
      <FileUploadTab
        {...defaultProps}
        batchResults={mockResults}
        onExportTXT={onExportTXT}
        onExportCSV={onExportCSV}
      />
    );

    expect(screen.getByText("File analysis results (1 reports)")).toBeDefined();
    expect(screen.getByText("92%")).toBeDefined();
    expect(screen.getByText("Majority AI content")).toBeDefined();

    const txtBtn = screen.getByText("Download TXT");
    fireEvent.click(txtBtn);
    expect(onExportTXT).toHaveBeenCalledTimes(1);

    const csvBtn = screen.getByText("Download CSV");
    fireEvent.click(csvBtn);
    expect(onExportCSV).toHaveBeenCalledTimes(1);
  });
});
