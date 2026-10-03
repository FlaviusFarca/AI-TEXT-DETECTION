import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CompareCard } from '../components/text-tab/CompareCard';
import type { DetectionResult } from '../types';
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
    model_key: 'v1',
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

  it('renders AI probability and High Confidence for decisive human result', () => {
    render(
      <CompareCard
        result={mockHumanResult}
        modelLabel="RoBERTa v1 (Primary Baseline)"
        onDownloadPDF={() => {}}
      />
    );

    expect(screen.getByText('3.2')).toBeInTheDocument();
    expect(screen.getByText(/High Confidence/i)).toBeInTheDocument();
  });

  it('renders Borderline Confidence for ambiguous result', () => {
    const mockBorderline: DetectionResult = {
      model_key: 'v1',
      label: 'AI-Generated',
      prob_ai: 52.0,
      prob_human: 48.0,
      ai_percentage: 50.0,
      num_chunks: 1,
      high_ai_segments: [],
      all_segments: [
        {
          text: 'This is a long analytical text containing more than forty words to test the statistical calibration of the confidence rating engine. When the model probability falls near fifty percent, the application communicates borderline uncertainty rather than making high confidence assertions on ambiguous documents.',
          ai_prob: 52.0,
          is_data: false
        }
      ]
    };

    render(
      <CompareCard
        result={mockBorderline}
        modelLabel="RoBERTa v1 (ChatGPT)"
        onDownloadPDF={() => {}}
      />
    );

    expect(screen.getByText('52.0')).toBeInTheDocument();
    expect(screen.getByText(/Borderline Confidence/i)).toBeInTheDocument();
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

  it('renders non-English language warning badge when linguistics indicates non-English text', () => {
    const nonEnglishLinguistics = {
      language_info: {
        language: 'French',
        is_english: false,
        warning: 'Detected French text.',
      },
    };

    render(
      <CompareCard
        result={mockAiResult}
        modelLabel="RoBERTa v2 (Multi-model)"
        onDownloadPDF={() => {}}
        linguistics={nonEnglishLinguistics}
      />
    );

    const warningBadge = screen.getByTestId('language-warning-badge');
    expect(warningBadge).toBeInTheDocument();
    expect(screen.getByText(/Non-English:/i)).toBeInTheDocument();
    expect(screen.getByText(/Detected French text/i)).toBeInTheDocument();
  });

  it('triggers onShare when Share Analysis button is clicked', () => {
    const onShare = vi.fn();
    render(
      <CompareCard
        result={mockAiResult}
        modelLabel="RoBERTa v2 (Multi-model)"
        onShare={onShare}
      />
    );

    const shareBtn = screen.getByText('Share Analysis');
    expect(shareBtn).toBeInTheDocument();
    fireEvent.click(shareBtn);
    expect(onShare).toHaveBeenCalledTimes(1);
  });
});
