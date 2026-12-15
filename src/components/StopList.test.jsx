import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import ReactGA from 'react-ga4';
import StopList from './StopList';
import { BookmarkProvider } from '../bookmarks';

// Mock react-ga4 to prevent initialization errors
vi.mock('react-ga4', () => ({
  default: {
    initialize: vi.fn(),
    event: vi.fn(),
  },
  initialize: vi.fn(),
  event: vi.fn(),
}));

describe('StopList Component', () => {
  beforeEach(() => {
    localStorage.clear();
    ReactGA.event.mockClear();
  });

  test('renders default selected stop on mount', () => {
    render(
      <MemoryRouter>
        <BookmarkProvider>
          <StopList handleSelection={vi.fn()} />
        </BookmarkProvider>
      </MemoryRouter>
    );

    // Initial selected stop is the first default bookmark: "2389"
    expect(screen.getByText('2389')).toBeInTheDocument();
    expect(screen.getByText('Monroe at Leonard')).toBeInTheDocument();
  });

  test('opens menu when selected stop list item is clicked', () => {
    render(
      <MemoryRouter>
        <BookmarkProvider>
          <StopList handleSelection={vi.fn()} />
        </BookmarkProvider>
      </MemoryRouter>
    );

    // Click the list item to open the dropdown
    fireEvent.click(screen.getByText('2389'));

    // Should display other bookmarks in menu
    expect(screen.getByText(/1100/)).toBeInTheDocument();
    expect(screen.getByText(/1509/)).toBeInTheDocument();
  });

  test('calls handleSelection when a different stop is selected', () => {
    const handleSelectionMock = vi.fn();
    render(
      <MemoryRouter>
        <BookmarkProvider>
          <StopList handleSelection={handleSelectionMock} />
        </BookmarkProvider>
      </MemoryRouter>
    );

    // Open dropdown
    fireEvent.click(screen.getByText('2389'));

    // Click on the second stop item
    fireEvent.click(screen.getByText(/1100/));

    expect(handleSelectionMock).toHaveBeenCalledWith('1100');
  });

  test('renders Add as a link to /map and tracks analytics when clicked', () => {
    render(
      <MemoryRouter>
        <BookmarkProvider>
          <StopList handleSelection={vi.fn()} />
        </BookmarkProvider>
      </MemoryRouter>
    );

    // Open dropdown
    fireEvent.click(screen.getByText('2389'));

    // Verify Add is a real <a href="/map/"> link and fires analytics on click
    const addLink = screen.getByRole('link', { name: /add/i });
    expect(addLink).toHaveAttribute('href', '/map/');
    fireEvent.click(addLink);

    expect(ReactGA.event).toHaveBeenCalledWith({
      category: 'button click',
      action: 'stopList add',
    });
  });

  test('deletes a bookmark when Delete button is clicked in edit mode', () => {
    const handleSelectionMock = vi.fn();
    render(
      <MemoryRouter>
        <BookmarkProvider>
          <StopList handleSelection={handleSelectionMock} />
        </BookmarkProvider>
      </MemoryRouter>
    );

    // Open dropdown
    fireEvent.click(screen.getByText('2389'));

    // Click Edit button to toggle delete buttons
    fireEvent.click(screen.getByText('Edit'));

    // Click the delete icon of the first bookmark (which is the active stop '2389')
    const deleteSVGs = screen.getAllByTestId('DeleteIcon');
    expect(deleteSVGs.length).toBeGreaterThan(0);
    fireEvent.click(deleteSVGs[0]);

    // Deleting the active stop should trigger handleSelection with the new top bookmark (index 0: '1100')
    expect(handleSelectionMock).toHaveBeenCalledWith('1100');

    // And now our bookmark state has 2 bookmarks instead of 3
    const stored = JSON.parse(localStorage.getItem('bookmarks'));
    expect(stored).toHaveLength(2);
    expect(stored.find(b => b.stop_code === '2389')).toBeUndefined();
  });

  test('deletes a non-active bookmark without changing active stop selection', () => {
    const handleSelectionMock = vi.fn();
    render(
      <MemoryRouter>
        <BookmarkProvider>
          <StopList activeStopID="2389" handleSelection={handleSelectionMock} />
        </BookmarkProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByText('2389'));
    fireEvent.click(screen.getByText('Edit'));

    const deleteSVGs = screen.getAllByTestId('DeleteIcon');
    fireEvent.click(deleteSVGs[1]); // Delete '1100' while '2389' is active

    expect(handleSelectionMock).not.toHaveBeenCalled();
    const stored = JSON.parse(localStorage.getItem('bookmarks'));
    expect(stored).toHaveLength(2);
    expect(stored.find(b => b.stop_code === '1100')).toBeUndefined();
  });

  test('toggles Edit and Done mode and displays unbookmarked activeStopID without selecting a bookmark', () => {
    render(
      <MemoryRouter>
        <BookmarkProvider>
          <StopList activeStopID="9999" handleSelection={vi.fn()} />
        </BookmarkProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('9999')).toBeInTheDocument();
    expect(screen.getByText('Not bookmarked')).toBeInTheDocument();

    fireEvent.click(screen.getByText('9999'));
    const menuItems = screen.getAllByRole('menuitem');
    expect(menuItems.every((item) => !item.classList.contains('Mui-selected'))).toBe(true);

    fireEvent.click(screen.getByText('Edit'));
    expect(screen.getByText('Done')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Done'));
    expect(screen.getByText('Edit')).toBeInTheDocument();
    expect(screen.queryByTestId('DeleteIcon')).not.toBeInTheDocument();
  });

  test('restores defaults and selects fallback stop when last bookmark is deleted', () => {
    localStorage.setItem('bookmarks', JSON.stringify([
      { stopID: '1234', stop_code: '1234', intersection: 'Only Stop', direction: 'Northbound' }
    ]));
    const handleSelectionMock = vi.fn();

    render(
      <MemoryRouter>
        <BookmarkProvider>
          <StopList activeStopID="1234" handleSelection={handleSelectionMock} />
        </BookmarkProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByText('1234'));
    fireEvent.click(screen.getByText('Edit'));
    fireEvent.click(screen.getByTestId('DeleteIcon'));

    expect(handleSelectionMock).toHaveBeenCalledWith('2389');
    const stored = JSON.parse(localStorage.getItem('bookmarks'));
    expect(stored).toHaveLength(3);
  });

  test('never sets aria-hidden="true" on an ancestor of the focused element when selecting a stop', async () => {
    const user = userEvent.setup();
    const violations = [];
    const origSetAttribute = Element.prototype.setAttribute;
    const setAttrSpy = vi.spyOn(Element.prototype, 'setAttribute').mockImplementation(function (name, value) {
      if (
        name === 'aria-hidden' &&
        String(value) === 'true' &&
        document.activeElement &&
        document.activeElement !== document.body &&
        this.contains(document.activeElement)
      ) {
        violations.push({
          ancestor: this.className || this.tagName,
          focused: `${document.activeElement.tagName}.${document.activeElement.className}`,
        });
      }
      return origSetAttribute.call(this, name, value);
    });

    try {
      render(
        <MemoryRouter>
          <BookmarkProvider>
            <StopList activeStopID="2389" handleSelection={vi.fn()} />
          </BookmarkProvider>
        </MemoryRouter>
      );

      // 1. Open the dropdown and select another stop using real pointer/focus semantics
      await user.click(screen.getByText('2389'));
      await user.click(screen.getByText(/1100/));

      // 2. Re-open and close via Escape key
      await user.click(screen.getByText('2389'));
      await user.keyboard('{Escape}');

      // 3. Re-open and click Add
      await user.click(screen.getByText('2389'));
      await user.click(screen.getByText('Add'));

      expect(violations).toEqual([]);
    } finally {
      setAttrSpy.mockRestore();
    }
  });
});
