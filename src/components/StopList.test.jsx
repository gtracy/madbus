import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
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

const mockNavigate = vi.fn();
vi.mock('react-router', async () => {
  const actual = await vi.importActual('react-router');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('StopList Component', () => {
  beforeEach(() => {
    localStorage.clear();
    mockNavigate.mockClear();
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

  test('navigates to map page when Add button is clicked', () => {
    render(
      <MemoryRouter>
        <BookmarkProvider>
          <StopList handleSelection={vi.fn()} />
        </BookmarkProvider>
      </MemoryRouter>
    );

    // Open dropdown
    fireEvent.click(screen.getByText('2389'));

    // Click Add button
    fireEvent.click(screen.getByText('Add'));

    expect(mockNavigate).toHaveBeenCalledWith('/map');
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

  test('toggles Edit and Done mode and falls back to first bookmark if activeStopID is unknown', () => {
    render(
      <MemoryRouter>
        <BookmarkProvider>
          <StopList activeStopID="9999" handleSelection={vi.fn()} />
        </BookmarkProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('2389')).toBeInTheDocument();

    fireEvent.click(screen.getByText('2389'));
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
});
