import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CompareCard } from '../components/text-tab/CompareCard';
import type { DetectionResult } from '../../types';
import React from 'react';

describe('CompareCard Component', () => {
  const mockAiResult: DetectionResult = {
    model_key: 'v2',
    label: 'AI-Generated',
    prob_ai: 96.1,
    prob_human: 3.9,
    ai_percentage: 100.0,
    num_chunks: 1,
    high_ai_segments: [],
    all_segments: []
  };

  const mockHumanResult: DetectionResult = {
    model_key: 'rf',
    label: 'Human-Written',
    prob_ai: 3.2,
    prob_human: 96.8,
    ai_percentage: 0.0,
    num_chunks: 1,
    high_ai_segments: [],
    all_segments: []
  };

  it('renders AI probability and High Confidence for high AI result', () => {
    render(
      <CompareCard
        result={mockAiResult}
        modelLabel="RoBERTa v2 (Multi-model)"
        onDownloadPDF={() => {}}
      />
    );

    expect(screen.getByText('96.1')).toBeInTheDocument();
    expect(screen.getByText(/Probability of AI Origin/i)).toBeInTheDocument();
    expect(screen.getByText(/High Confidence/i)).toBeInTheDocument();
    expect(screen.getByText('RoBERTa v2 (Multi-model)')).toBeInTheDocument();
  });

  it('renders AI probability and Low Confidence for human result', () => {
    render(
      <CompareCard
        result={mockHumanResult}
        modelLabel="Stylometric Random Forest"
        onDownloadPDF={() => {}}
      />
    );

    expect(screen.getByText('3.2')).toBeInTheDocument();
    expect(screen.getByText(/Low Confidence/i)).toBeInTheDocument();
  });

  it('triggers onDownloadPDF when export button is clicked', () => {
    const onDownload = vi.fn();
    render(
      <CompareCard
        result={mockAiResult}
        modelLabel="RoBERTa v2 (Multi-model)"
        onDownloadPDF={onDownload}
      />
    );

    const exportBtn = screen.getByText('Export');
    fireEvent.click(exportBtn);
    expect(onDownload).toHaveBeenCalledTimes(1);
  });
});
