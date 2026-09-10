import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SingleResultCard } from '../components/text-tab/SingleResultCard';
import type { DetectionResult } from '../types';
import React from 'react';

describe('SingleResultCard Component', () => {
  const mockResult: DetectionResult = {
    model_key: 'v2',
    label: 'RoBERTa v2',
    prob_ai: 88.4,
    prob_human: 11.6,
    ai_percentage: 100.0,
    num_chunks: 2,
    high_ai_segments: [
      { text: 'AI sentence fragment', ai_prob: 88.4, is_data: false }
    ],
    all_segments: []
  };

  it('renders probability score and AI status badge', () => {
    render(<SingleResultCard result={mockResult} threshold={50} onDownloadPDF={() => {}} />);

    expect(screen.getByText('88.4')).toBeInTheDocument();
    expect(screen.getByText('AI-Generated')).toBeInTheDocument();
    expect(screen.getByText(/Probability of AI Origin/i)).toBeInTheDocument();
    expect(screen.getByText(/Analyzed across/i)).toBeInTheDocument();
  });

  it('triggers onDownloadPDF on download button click', () => {
    const onDownload = vi.fn();
    render(<SingleResultCard result={mockResult} threshold={50} onDownloadPDF={onDownload} />);

    const downloadBtn = screen.getByText(/Download Signed PDF Report/i);
    fireEvent.click(downloadBtn);
    expect(onDownload).toHaveBeenCalledTimes(1);
  });

  it('renders Copy Markdown and Copy JSON academic export buttons', () => {
    // Mock navigator.clipboard safely
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: vi.fn().mockImplementation(() => Promise.resolve()),
      },
      configurable: true,
      writable: true,
    });

    render(<SingleResultCard result={mockResult} threshold={50} onDownloadPDF={() => {}} />);

    const copyMdBtn = screen.getByText('Copy Markdown');
    expect(copyMdBtn).toBeInTheDocument();
    fireEvent.click(copyMdBtn);
    expect(navigator.clipboard.writeText).toHaveBeenCalled();

    const copyJsonBtn = screen.getByText('Copy JSON');
    expect(copyJsonBtn).toBeInTheDocument();
    fireEvent.click(copyJsonBtn);
    expect(navigator.clipboard.writeText).toHaveBeenCalled();
  });

  it('renders non-English language warning badge when linguistics indicates non-English text', () => {
    const nonEnglishLinguistics = {
      language_info: {
        language: 'Romanian',
        is_english: false,
        warning: 'Detected Romanian language.',
      },
    };

    render(
      <SingleResultCard
        result={mockResult}
        threshold={50}
        onDownloadPDF={() => {}}
        linguistics={nonEnglishLinguistics}
      />
    );

    const warningBadge = screen.getByTestId('language-warning-badge');
    expect(warningBadge).toBeInTheDocument();
    expect(screen.getByText(/Non-English Language Detected/i)).toBeInTheDocument();
    expect(screen.getByText(/Detected Romanian language/i)).toBeInTheDocument();
  });
});
