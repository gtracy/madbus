import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import InstallPWA from './InstallPWA';

vi.mock('react-ga4', () => ({
  default: {
    initialize: vi.fn(),
    event: vi.fn(),
  },
  initialize: vi.fn(),
  event: vi.fn(),
}));

describe('InstallPWA Component', () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  test('renders nothing when beforeinstallprompt has not fired', () => {
    const { container } = render(<InstallPWA />);
    expect(container.firstChild).toBeNull();
  });

  test('shows install button on beforeinstallprompt and calls prompt() on click', () => {
    render(<InstallPWA />);

    const promptMock = vi.fn();
    const installEvent = new Event('beforeinstallprompt');
    installEvent.preventDefault = vi.fn();
    installEvent.prompt = promptMock;

    act(() => {
      window.dispatchEvent(installEvent);
    });

    expect(installEvent.preventDefault).toHaveBeenCalled();
    const button = screen.getByRole('button');
    expect(screen.getByText('install app')).toBeInTheDocument();

    fireEvent.click(button);
    expect(promptMock).toHaveBeenCalledTimes(1);
  });

  test('hides install button when app is already in standalone mode', () => {
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === '(display-mode: standalone)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    const { container } = render(<InstallPWA />);

    const installEvent = new Event('beforeinstallprompt');
    installEvent.preventDefault = vi.fn();
    installEvent.prompt = vi.fn();
    act(() => {
      window.dispatchEvent(installEvent);
    });

    expect(container.firstChild).toBeNull();
  });

  test('removes beforeinstallprompt and appinstalled listeners on unmount', () => {
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(<InstallPWA />);

    unmount();

    expect(removeSpy).toHaveBeenCalledWith('beforeinstallprompt', expect.any(Function));
    expect(removeSpy).toHaveBeenCalledWith('appinstalled', expect.any(Function));
  });
});
