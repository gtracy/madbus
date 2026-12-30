import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { BookmarkProvider, useBookmarks } from './bookmarks';

// A helper component to read and write bookmarks in the test
function BookmarkTestComponent() {
  const { bookmarks, setBookmarks, isFirstVisit, completeOnboarding } = useBookmarks();
  return (
    <div>
      <div data-testid="bookmarks-length">{bookmarks.length}</div>
      <div data-testid="first-bookmark">{bookmarks[0]?.stopID}</div>
      <div data-testid="is-first-visit">{String(isFirstVisit)}</div>
      <button onClick={completeOnboarding}>Complete Onboarding</button>
      <button
        onClick={() => setBookmarks([{ stopID: "9999", stop_code: "9999", intersection: "Test", direction: "Northbound" }])}
      >
        Set One Bookmark
      </button>
      <button onClick={() => setBookmarks([])}>Clear Bookmarks</button>
      <button onClick={() => setBookmarks('invalid')}>Set Invalid Bookmarks</button>
    </div>
  );
}

describe('BookmarkProvider and useBookmarks', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('provides default bookmarks when localStorage is empty', () => {
    render(
      <BookmarkProvider>
        <BookmarkTestComponent />
      </BookmarkProvider>
    );

    expect(screen.getByTestId('bookmarks-length').textContent).toBe('3');
    expect(screen.getByTestId('first-bookmark').textContent).toBe('2389');
  });

  test('loads bookmarks from localStorage', () => {
    const customBookmarks = [
      { stopID: '1234', stop_code: '1234', intersection: 'Custom Stop', direction: 'Southbound' }
    ];
    localStorage.setItem('bookmarks', JSON.stringify(customBookmarks));

    render(
      <BookmarkProvider>
        <BookmarkTestComponent />
      </BookmarkProvider>
    );

    expect(screen.getByTestId('bookmarks-length').textContent).toBe('1');
    expect(screen.getByTestId('first-bookmark').textContent).toBe('1234');
  });

  test('updates bookmarks and saves to localStorage', () => {
    render(
      <BookmarkProvider>
        <BookmarkTestComponent />
      </BookmarkProvider>
    );

    fireEvent.click(screen.getByText('Set One Bookmark'));

    expect(screen.getByTestId('bookmarks-length').textContent).toBe('1');
    expect(screen.getByTestId('first-bookmark').textContent).toBe('9999');

    const stored = JSON.parse(localStorage.getItem('bookmarks'));
    expect(stored).toHaveLength(1);
    expect(stored[0].stopID).toBe('9999');
  });

  test('restores defaults when attempting to clear all bookmarks', () => {
    render(
      <BookmarkProvider>
        <BookmarkTestComponent />
      </BookmarkProvider>
    );

    // First make it 1 bookmark
    fireEvent.click(screen.getByText('Set One Bookmark'));
    expect(screen.getByTestId('bookmarks-length').textContent).toBe('1');

    // Clear it
    fireEvent.click(screen.getByText('Clear Bookmarks'));

    // Should inject defaults
    expect(screen.getByTestId('bookmarks-length').textContent).toBe('3');
    expect(screen.getByTestId('first-bookmark').textContent).toBe('2389');
  });

  test('falls back to defaults when localStorage contains malformed JSON', () => {
    localStorage.setItem('bookmarks', '{not-valid-json');

    render(
      <BookmarkProvider>
        <BookmarkTestComponent />
      </BookmarkProvider>
    );

    expect(screen.getByTestId('bookmarks-length').textContent).toBe('3');
    expect(screen.getByTestId('first-bookmark').textContent).toBe('2389');
  });

  test('ignores non-array values passed to setBookmarks', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    render(
      <BookmarkProvider>
        <BookmarkTestComponent />
      </BookmarkProvider>
    );

    fireEvent.click(screen.getByText('Set Invalid Bookmarks'));

    expect(logSpy).toHaveBeenCalledWith('ERROR: stop list needs to be a list');
    expect(screen.getByTestId('bookmarks-length').textContent).toBe('3');
    logSpy.mockRestore();
  });

  test('isFirstVisit is true for a brand-new visitor with empty localStorage', () => {
    render(
      <BookmarkProvider>
        <BookmarkTestComponent />
      </BookmarkProvider>
    );

    // Even though the provider effect writes default bookmarks on mount,
    // first-visit detection happened synchronously before that write.
    expect(localStorage.getItem('bookmarks')).not.toBeNull();
    expect(screen.getByTestId('is-first-visit').textContent).toBe('true');
  });

  test('isFirstVisit is false when bookmarks already exist (existing returning user)', () => {
    localStorage.setItem(
      'bookmarks',
      JSON.stringify([{ stopID: '1234', stop_code: '1234', intersection: 'Custom Stop', direction: 'Southbound' }])
    );

    render(
      <BookmarkProvider>
        <BookmarkTestComponent />
      </BookmarkProvider>
    );

    expect(screen.getByTestId('is-first-visit').textContent).toBe('false');
  });

  test('isFirstVisit is false when madbus_onboarded is true', () => {
    localStorage.setItem('madbus_onboarded', 'true');

    render(
      <BookmarkProvider>
        <BookmarkTestComponent />
      </BookmarkProvider>
    );

    expect(screen.getByTestId('is-first-visit').textContent).toBe('false');
  });

  test('completeOnboarding persists madbus_onboarded and clears isFirstVisit', () => {
    render(
      <BookmarkProvider>
        <BookmarkTestComponent />
      </BookmarkProvider>
    );

    expect(screen.getByTestId('is-first-visit').textContent).toBe('true');

    fireEvent.click(screen.getByText('Complete Onboarding'));

    expect(localStorage.getItem('madbus_onboarded')).toBe('true');
    expect(screen.getByTestId('is-first-visit').textContent).toBe('false');
  });

  test('falls back to non-first-visit when localStorage reads throw', () => {
    const getItemSpy = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('storage unavailable');
      });

    render(
      <BookmarkProvider>
        <BookmarkTestComponent />
      </BookmarkProvider>
    );

    expect(screen.getByTestId('is-first-visit').textContent).toBe('false');
    expect(screen.getByTestId('bookmarks-length').textContent).toBe('3');
    getItemSpy.mockRestore();
  });

  test('completeOnboarding does not throw when localStorage writes throw', () => {
    render(
      <BookmarkProvider>
        <BookmarkTestComponent />
      </BookmarkProvider>
    );

    const setItemSpy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('storage unavailable');
      });

    fireEvent.click(screen.getByText('Complete Onboarding'));

    expect(screen.getByTestId('is-first-visit').textContent).toBe('false');
    setItemSpy.mockRestore();
  });
});
