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
    expect(screen.getByText(/2 fragments evaluated/i)).toBeInTheDocument();
  });

  it('triggers onDownloadPDF on export button click', () => {
    const onDownload = vi.fn();
    render(<SingleResultCard result={mockResult} threshold={50} onDownloadPDF={onDownload} />);

    const downloadBtn = screen.getByText('Export');
    fireEvent.click(downloadBtn);
    expect(onDownload).toHaveBeenCalledTimes(1);
  });

  it('triggers onShare on Share Analysis button click and does not render copy buttons', () => {
    const onShare = vi.fn();
    render(<SingleResultCard result={mockResult} threshold={50} onShare={onShare} />);

    const shareBtn = screen.getByText('Share Analysis');
    expect(shareBtn).toBeInTheDocument();
    fireEvent.click(shareBtn);
    expect(onShare).toHaveBeenCalledTimes(1);

    expect(screen.queryByText('Copy Markdown')).not.toBeInTheDocument();
    expect(screen.queryByText('Copy JSON')).not.toBeInTheDocument();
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
    expect(screen.getByText(/Non-English:/i)).toBeInTheDocument();
    expect(screen.getByText(/Detected Romanian language/i)).toBeInTheDocument();
  });
});
