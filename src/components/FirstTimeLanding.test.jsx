import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import FirstTimeLanding from './FirstTimeLanding';

vi.mock('react-ga4', () => ({
  default: {
    initialize: vi.fn(),
    event: vi.fn(),
  },
  initialize: vi.fn(),
  event: vi.fn(),
}));

describe('FirstTimeLanding Component', () => {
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

  function renderLanding(onGetStarted = vi.fn()) {
    render(
      <MemoryRouter>
        <FirstTimeLanding onGetStarted={onGetStarted} />
      </MemoryRouter>
    );
    return onGetStarted;
  }

  test('renders headline, value props, Get Started CTA, and /about install fallback', () => {
    renderLanding();

    expect(screen.getByRole('heading', { level: 1, name: /madtransit/i })).toBeInTheDocument();
    expect(screen.getByText(/real-time madison metro bus arrivals/i)).toBeInTheDocument();
    expect(
      screen.getByText(/choose your favorite madison metro stops/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/minimalist real-time arrival estimates/i)).toBeInTheDocument();
    expect(screen.getByText(/free to use/i)).toBeInTheDocument();
    expect(screen.getByText(/install it as an app \(pwa\)/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /get started/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /install instructions/i })).toHaveAttribute(
      'href',
      '/about/'
    );
  });

  test('calls onGetStarted when Get Started is clicked', () => {
    const onGetStarted = renderLanding();

    fireEvent.click(screen.getByRole('button', { name: /get started/i }));

    expect(onGetStarted).toHaveBeenCalledTimes(1);
  });

  test('shows the InstallPWA install control when beforeinstallprompt fires', () => {
    renderLanding();

    // No install prompt yet: only the /about fallback link is shown.
    expect(screen.queryByText('install app')).not.toBeInTheDocument();

    const installEvent = new Event('beforeinstallprompt');
    installEvent.preventDefault = vi.fn();
    installEvent.prompt = vi.fn();
    act(() => {
      window.dispatchEvent(installEvent);
    });

    expect(screen.getByText('install app')).toBeInTheDocument();
  });
});
