import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { HighlightedText } from '../components/text-tab/HighlightedText';
import type { DetectionResult } from '../../types';
import React from 'react';

describe('HighlightedText Component', () => {
  const mockResult: DetectionResult = {
    model_key: 'v2',
    label: 'AI-Generated',
    prob_ai: 95.0,
    prob_human: 5.0,
    ai_percentage: 100.0,
    num_chunks: 2,
    high_ai_segments: [],
    all_segments: [
      { text: 'First segment analyzed.', ai_prob: 92.0, is_data: false },
      { text: 'Second segment analyzed.', ai_prob: 15.0, is_data: false }
    ]
  };

  it('renders section title, legend, and text fragments', () => {
    render(
      <HighlightedText
        activeDisplayResult={mockResult}
        threshold={50}
        hoveredSegment={null}
        setHoveredSegment={() => {}}
      />
    );

    expect(screen.getByText(/Highlighted Text Analysis/i)).toBeInTheDocument();
    expect(screen.getByText('First segment analyzed.')).toBeInTheDocument();
    expect(screen.getByText('Second segment analyzed.')).toBeInTheDocument();
    expect(screen.getByText(/Live Threshold: 50%/i)).toBeInTheDocument();
  });

  it('triggers setHoveredSegment on mouse enter and mouse leave', () => {
    const setHover = vi.fn();
    render(
      <HighlightedText
        activeDisplayResult={mockResult}
        threshold={50}
        hoveredSegment={null}
        setHoveredSegment={setHover}
      />
    );

    const firstSegment = screen.getByText('First segment analyzed.');
    fireEvent.mouseEnter(firstSegment);
    expect(setHover).toHaveBeenCalledWith({
      text: 'First segment analyzed.',
      prob: 92.0,
      is_data: false,
      idx: 0
    });

    fireEvent.mouseLeave(firstSegment);
    expect(setHover).toHaveBeenCalledWith(null);
  });
});
