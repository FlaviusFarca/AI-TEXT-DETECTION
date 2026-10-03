/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element, jsx-a11y/alt-text */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import React, { Suspense } from 'react';
import VerifyHashPage from '../verify/[hash]/page';
import { apiClient } from '../services/api';

vi.mock('../services/api', () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

vi.mock('next/image', () => ({
  default: (props: any) => <img {...props} />,
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: any) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

let mockSearchParamModel = '';
vi.mock('next/navigation', () => ({
  useSearchParams: () => ({
    get: (key: string) => (key === 'model' ? mockSearchParamModel : null),
  }),
}));

describe('VerifyHashPage', () => {
  const dummyHash = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';

  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParamModel = '';
  });

  it('renders loading state initially', async () => {
    (apiClient.get as any).mockReturnValue(new Promise(() => {})); // Never resolves
    render(
      <Suspense fallback={<div>Loading suspense...</div>}>
        <VerifyHashPage params={{ hash: dummyHash }} />
      </Suspense>
    );

    expect(screen.getByText(/Querying Verification Registry/i)).toBeInTheDocument();
    expect(screen.getByText(dummyHash)).toBeInTheDocument();
  });

  it('renders verified record and highlighted text when hash is found in database', async () => {
    mockSearchParamModel = 'v2';
    (apiClient.get as any).mockResolvedValue({
      data: {
        verified: true,
        found_in_database: true,
        sha256: dummyHash,
        sha256_hash: dummyHash,
        verdict: 'Human-Written',
        prob_ai: 12.4,
        prob_human: 87.6,
        model_key: 'v2',
        certified_at: '2026-10-02T12:00:00Z',
        segments: [
          { text: 'First human sentence.', ai_prob: 10.0, is_data: false },
          { text: 'Second borderline sentence.', ai_prob: 45.0, is_data: false },
          { text: 'Third generated sentence.', ai_prob: 88.0, is_data: false },
        ],
      },
    });

    render(
      <Suspense fallback={<div>Loading suspense...</div>}>
        <VerifyHashPage params={{ hash: dummyHash }} />
      </Suspense>
    );

    await waitFor(() => {
      expect(screen.getByText('Cryptographic Audit Record')).toBeInTheDocument();
    });

    expect(screen.getByText('Verified Record')).toBeInTheDocument();
    expect(screen.getByText('Model: V2')).toBeInTheDocument();
    expect(screen.getByText('Human-Written')).toBeInTheDocument();
    expect(screen.getByText(/87.6%/)).toBeInTheDocument();
    expect(screen.getAllByText(/RoBERTa v2 \(Multi-Model Classifier\)/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(dummyHash)).toBeInTheDocument();

    // Verify Highlighted Text Section is rendered
    expect(screen.getByText('Analysis Highlighted Text')).toBeInTheDocument();
    expect(screen.getByText('3 sentences')).toBeInTheDocument();
    expect(screen.getByText(/First human sentence/i)).toBeInTheDocument();
    expect(screen.getByText(/Second borderline sentence/i)).toBeInTheDocument();
    expect(screen.getByText(/Third generated sentence/i)).toBeInTheDocument();

    // Test hovering on a segment
    const segmentSpan = screen.getByText(/Third generated sentence/i);
    fireEvent.mouseEnter(segmentSpan);
    expect(screen.getByText('Inspecting Sentence #3')).toBeInTheDocument();
    expect(screen.getByText('88.0% AI Probability')).toBeInTheDocument();
  });

  it('renders model RoBERTa v1 when model=v1 is returned', async () => {
    mockSearchParamModel = 'v1';
    (apiClient.get as any).mockResolvedValue({
      data: {
        verified: true,
        found_in_database: true,
        sha256: dummyHash,
        sha256_hash: dummyHash,
        verdict: 'AI-Generated',
        prob_ai: 94.2,
        prob_human: 5.8,
        model_key: 'v1',
        certified_at: '2026-10-02T12:00:00Z',
        segments: [{ text: 'Deep learning generated paragraph.', ai_prob: 94.2 }],
      },
    });

    render(
      <Suspense fallback={<div>Loading suspense...</div>}>
        <VerifyHashPage params={{ hash: dummyHash }} />
      </Suspense>
    );

    await waitFor(() => {
      expect(screen.getByText('Model: V1')).toBeInTheDocument();
    });

    expect(screen.getAllByText(/RoBERTa v1 \(Primary Baseline\)/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Analysis Highlighted Text')).toBeInTheDocument();
  });

  it('renders unregistered state when hash is not found in database', async () => {
    (apiClient.get as any).mockResolvedValue({
      data: {
        verified: false,
        found_in_database: false,
        checked: true,
        sha256: dummyHash,
        sha256_hash: dummyHash,
        verified_at: '2026-10-02T12:00:00Z',
      },
    });

    render(
      <Suspense fallback={<div>Loading suspense...</div>}>
        <VerifyHashPage params={{ hash: dummyHash }} />
      </Suspense>
    );

    await waitFor(() => {
      expect(screen.getByText('Unregistered Digest')).toBeInTheDocument();
    });

    expect(screen.getByText(/No matching persistent scan was found/i)).toBeInTheDocument();
    expect(screen.getByText(dummyHash)).toBeInTheDocument();
  });

  it('renders error state on API failure', async () => {
    (apiClient.get as any).mockRejectedValue(new Error('Network error'));

    render(
      <Suspense fallback={<div>Loading suspense...</div>}>
        <VerifyHashPage params={{ hash: dummyHash }} />
      </Suspense>
    );

    await waitFor(() => {
      expect(screen.getByText('Verification Query Failed')).toBeInTheDocument();
    });

    expect(screen.getByText('Retry')).toBeInTheDocument();
  });
});
