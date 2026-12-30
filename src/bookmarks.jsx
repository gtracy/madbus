// interface for bookmarks in localStorage

import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const BookmarkContext = createContext();

const bookmarkDefaults = [
    {stopID:"2389",stop_code:"2389",intersection:"Monroe at Leonard",direction:"Eastbound"},
    {stopID:"1100",stop_code:"1100",intersection:"E Mifflin at N Pinckney",direction:"Westbound"},
    {stopID:"1509",stop_code:"1509",intersection:"Williamson at S Blount",direction:"Eastbound"}
  ];

// A returning user has either completed onboarding before, or already has
// bookmarks saved from a prior visit (existing users who predate the
// onboarding flag). This must be read synchronously during the initial
// render, before the effect below writes bookmarkDefaults to localStorage —
// otherwise every first-time visitor would look like a returning user.
// If localStorage is unavailable (private browsing, disabled storage),
// degrade gracefully to the arrivals view instead of crashing.
function detectFirstVisit() {
    try {
        return localStorage.getItem('madbus_onboarded') !== 'true'
            && localStorage.getItem('bookmarks') === null;
    } catch (e) {
        return false;
    }
}

function BookmarkProvider({ children }) {
    const [bookmarks, setBookmarksState] = useState(getBookmarks);
    const [isFirstVisit, setIsFirstVisit] = useState(detectFirstVisit);

    function getBookmarks() {
        try {
            const bookmarks = JSON.parse(localStorage.getItem('bookmarks'));
            if (!Array.isArray(bookmarks) || bookmarks.length === 0) {
                return bookmarkDefaults;
            }
            return bookmarks;
        } catch (e) {
            return bookmarkDefaults;
        }
    }

    useEffect(() => {
        try {
            localStorage.setItem('bookmarks', JSON.stringify(bookmarks));
        } catch (e) {
            // Storage unavailable; bookmarks still work for this session.
        }
    }, [bookmarks]);

    const setBookmarks = (stopList) => {
        if (!Array.isArray(stopList)) {
            console.log('ERROR: stop list needs to be a list');
        } else {
            // never let the user remove the last bookmark. if the
            // list is empty, inject the defaults
            if( stopList.length === 0 ) {
                stopList = bookmarkDefaults;
            }
            setBookmarksState(stopList);
        }
    };

    const completeOnboarding = useCallback(() => {
        try {
            localStorage.setItem('madbus_onboarded', 'true');
        } catch (e) {
            // Storage unavailable; still transition into arrivals now.
        }
        setIsFirstVisit(false);
    }, []);

    return (
      <BookmarkContext.Provider value={{ bookmarks, setBookmarks, isFirstVisit, completeOnboarding }}>
        {children}
      </BookmarkContext.Provider>
    );
}

function useBookmarks() {
  return useContext(BookmarkContext);
}

export { BookmarkProvider, useBookmarks };
