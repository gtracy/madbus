import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import AboutPage, { FAQ_ITEMS } from './AboutPage';
import { getFaqAnswerText } from './faqData';
import NotFoundPage from './NotFoundPage';

describe('AboutPage', () => {
  test('renders semantic landmarks, heading, FAQ content, and navigation links', () => {
    render(
      <MemoryRouter initialEntries={['/about']}>
        <AboutPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /about madtransit/i })).toBeInTheDocument();

    // Verify all FAQ items, steps, and images are visible
    for (const item of FAQ_ITEMS) {
      expect(screen.getByRole('heading', { level: 3, name: item.question })).toBeInTheDocument();
      expect(screen.getByText(item.answer)).toBeInTheDocument();
      if (item.steps) {
        for (const { label, text } of item.steps) {
          expect(screen.getByText(`${label}:`)).toBeInTheDocument();
          expect(screen.getByText(text)).toBeInTheDocument();
        }
      }
      if (item.images) {
        for (const image of item.images) {
          const img = screen.getByRole('img', { name: image.alt });
          expect(img).toHaveAttribute('src', image.src);
          expect(img).toHaveAttribute('width', String(image.width));
          expect(img).toHaveAttribute('height', String(image.height));
          expect(screen.getByText(image.caption)).toBeInTheDocument();
        }
      }
    }

    // Verify navigation links to / and /map
    const homeLinks = screen.getAllByRole('link', { name: /arrivals/i });
    expect(homeLinks.some((link) => link.getAttribute('href') === '/')).toBe(true);

    const mapLinks = screen.getAllByRole('link', { name: /map|1,684 stops/i });
    expect(mapLinks.some((link) => link.getAttribute('href') === '/map/')).toBe(true);
  });

  test('sets React 19 metadata and embeds matching FAQPage JSON-LD schema', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/about']}>
        <AboutPage />
      </MemoryRouter>
    );

    expect(document.title).toBe('About MadTransit — Madison Metro Bus Tracker FAQ');
    expect(document.head.querySelector('meta[name="description"]')).toHaveAttribute(
      'content',
      expect.stringContaining('MadTransit')
    );
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://madisonbus.org/about/'
    );

    const jsonLdScript = container.querySelector('script[type="application/ld+json"]')
      || document.head.querySelector('script[type="application/ld+json"]');
    expect(jsonLdScript).not.toBeNull();

    const parsed = JSON.parse(jsonLdScript.textContent);
    expect(parsed['@context']).toBe('https://schema.org');
    expect(parsed['@type']).toBe('FAQPage');
    expect(parsed.mainEntity).toHaveLength(FAQ_ITEMS.length);
    FAQ_ITEMS.forEach((item, index) => {
      expect(parsed.mainEntity[index]['@type']).toBe('Question');
      expect(parsed.mainEntity[index].name).toBe(item.question);
      expect(parsed.mainEntity[index].acceptedAnswer['@type']).toBe('Answer');
      expect(parsed.mainEntity[index].acceptedAnswer.text).toBe(getFaqAnswerText(item));
    });
  });
});

describe('NotFoundPage', () => {
  test('renders 404 heading, noindex metadata, and links to / and /map', () => {
    render(
      <MemoryRouter initialEntries={['/does-not-exist']}>
        <NotFoundPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /page not found/i })).toBeInTheDocument();

    expect(document.title).toBe('Page Not Found — MadTransit');
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex');

    expect(screen.getByRole('link', { name: /view bus arrivals/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /explore stop map/i })).toHaveAttribute('href', '/map/');
  });
});
