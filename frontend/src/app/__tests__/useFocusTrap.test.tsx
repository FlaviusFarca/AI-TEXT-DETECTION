import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { useFocusTrap } from '../hooks/useFocusTrap';

function TestModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const ref = useFocusTrap(isOpen, onClose);
  if (!isOpen) return null;
  return (
    <div ref={ref} tabIndex={-1} data-testid="modal">
      <button data-testid="btn-first">First</button>
      <input data-testid="input-middle" defaultValue="text" />
      <button data-testid="btn-last">Last</button>
    </div>
  );
}

describe('useFocusTrap Hook', () => {
  it('calls onClose when Escape key is pressed', () => {
    const onClose = vi.fn();
    render(<TestModal isOpen={true} onClose={onClose} />);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not call onClose when Escape is pressed while closed', () => {
    const onClose = vi.fn();
    render(<TestModal isOpen={false} onClose={onClose} />);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });
});
