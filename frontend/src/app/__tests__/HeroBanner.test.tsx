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

  it('renders all 4 empirical benchmark trust metrics', () => {
    render(<HeroBanner />);
    expect(screen.getByText('96.1%')).toBeInTheDocument();
    expect(screen.getByText(/Accuracy on GPT-4/i)).toBeInTheDocument();
    
    expect(screen.getByText('88.5%')).toBeInTheDocument();
    expect(screen.getByText(/Cross-model generalization/i)).toBeInTheDocument();
    
    expect(screen.getByText('99.6%')).toBeInTheDocument();
    expect(screen.getByText(/In-domain accuracy/i)).toBeInTheDocument();
    
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText(/Forensics engines/i)).toBeInTheDocument();
  });
});
