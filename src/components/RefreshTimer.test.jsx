import React from 'react';
import { render, screen, act } from '@testing-library/react';
import RefreshTimer from './RefreshTimer';

// Mock react-ga4 to prevent initialization errors
vi.mock('react-ga4', () => ({
  default: {
    initialize: vi.fn(),
    event: vi.fn(),
  },
  initialize: vi.fn(),
  event: vi.fn(),
}));

describe('RefreshTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('renders with initial progress of 30 seconds', () => {
    render(<RefreshTimer handleRefresh={vi.fn()} />);
    expect(screen.getByText('30')).toBeInTheDocument();
  });

  test('counts down one second per second', () => {
    render(<RefreshTimer handleRefresh={vi.fn()} />);

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(screen.getByText('25')).toBeInTheDocument();
  });

  test('triggers handleRefresh and resets to 30 after 30 seconds', () => {
    const handleRefreshMock = vi.fn();
    render(<RefreshTimer handleRefresh={handleRefreshMock} />);

    act(() => {
      vi.advanceTimersByTime(29000);
    });
    expect(handleRefreshMock).not.toHaveBeenCalled();
    expect(screen.getByText('1')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(handleRefreshMock).toHaveBeenCalledTimes(1);
    expect(handleRefreshMock).toHaveBeenCalledWith(true);
    expect(screen.getByText('30')).toBeInTheDocument();
  });
});
