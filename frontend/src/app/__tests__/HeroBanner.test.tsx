import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { HeroBanner } from '../components/HeroBanner';
import React from 'react';

describe('HeroBanner Component', () => {
  it('renders null when hero banner is omitted to maximize workspace canvas', () => {
    const { container } = render(<HeroBanner />);
    expect(container.firstChild).toBeNull();
  });
});
