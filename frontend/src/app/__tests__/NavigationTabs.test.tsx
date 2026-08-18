import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NavigationTabs } from '../components/NavigationTabs';
import React from 'react';

describe('NavigationTabs Component', () => {
  it('renders all 4 navigation tabs', () => {
    const onSelect = vi.fn();
    render(<NavigationTabs activeTab="text" onSelectTab={onSelect} />);

    expect(screen.getByText('Write / Paste text')).toBeInTheDocument();
    expect(screen.getByText('Upload file')).toBeInTheDocument();
    expect(screen.getByText('Model Guide')).toBeInTheDocument();
    expect(screen.getByText('Performance Metrics')).toBeInTheDocument();
  });

  it('triggers onSelectTab callback when a tab is clicked', () => {
    const onSelect = vi.fn();
    render(<NavigationTabs activeTab="text" onSelectTab={onSelect} />);

    const fileTab = screen.getByText('Upload file');
    fireEvent.click(fileTab);
    expect(onSelect).toHaveBeenCalledWith('file');

    const metricsTab = screen.getByText('Performance Metrics');
    fireEvent.click(metricsTab);
    expect(onSelect).toHaveBeenCalledWith('metrics');
  });

  it('correctly sets aria-selected on the active tab', () => {
    render(<NavigationTabs activeTab="guide" onSelectTab={() => {}} />);
    const guideTab = screen.getByRole('tab', { name: /Model Guide/i });
    expect(guideTab).toHaveAttribute('aria-selected', 'true');

    const textTab = screen.getByRole('tab', { name: /Write \/ Paste text/i });
    expect(textTab).toHaveAttribute('aria-selected', 'false');
  });
});
