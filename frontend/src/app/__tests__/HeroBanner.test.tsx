import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { HeroBanner } from '../components/HeroBanner';
import React from 'react';

describe('HeroBanner Component', () => {
  it('renders main application title and subtitle', () => {
    render(<HeroBanner />);
    expect(screen.getByText(/AI Generated Text Detection/i)).toBeInTheDocument();
    expect(screen.getByText(/Neural \(RoBERTa\) & Stylometric Forensics/i)).toBeInTheDocument();
  });

  it('renders a clean, focused header without redundant metric clutter', () => {
    const { container } = render(<HeroBanner />);
    expect(container.querySelector('h1')).toBeInTheDocument();
    // Confirms the 4 vanity metrics have been removed from the header to let the editor be the centerpiece
    expect(screen.queryByText('96.1%')).not.toBeInTheDocument();
    expect(screen.queryByText('88.5%')).not.toBeInTheDocument();
  });
});
