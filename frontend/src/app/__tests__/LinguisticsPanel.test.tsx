import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LinguisticsPanel } from '../components/text-tab/LinguisticsPanel';
import type { LinguisticsData } from '../../types';
import React from 'react';

describe('LinguisticsPanel Component', () => {
  it('returns null when linguistics prop is not provided', () => {
    const { container } = render(<LinguisticsPanel linguistics={undefined} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders all 4 linguistic insight cards with correct values', () => {
    const mockLinguistics: LinguisticsData = {
      wps: 19.5,
      ari: 12.3,
      ttr: 0.74,
      formal_pct: 8.2,
      sentiment: 'Neutral'
    };

    render(<LinguisticsPanel linguistics={mockLinguistics} />);

    expect(screen.getByText(/Stylistic & Linguistic Insights/i)).toBeInTheDocument();
    expect(screen.getByText('19.5 w/s')).toBeInTheDocument();
    expect(screen.getByText('12.3')).toBeInTheDocument();
    expect(screen.getByText('0.74 TTR')).toBeInTheDocument();
    expect(screen.getByText('8.2%')).toBeInTheDocument();
  });
});
