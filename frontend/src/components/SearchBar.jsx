import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../utils/api";
import { findMatch } from "../utils/textMatch";
import "./SearchBar.css";

// Search bar in the header. Results come from GET /api/search?q=... and show
// in a dropdown split into Courses and Tutors.
//
// Clicking a tutor opens their profile. Clicking a course searches for its
// code, which lists the tutors who teach it (the backend links tutors through
// courses when the query has a number in it).

const NO_RESULTS = { courses: [], tutors: [] };

// Wait this long after the last keystroke before calling the backend, so
// typing "data structures" doesn't send 15 requests
const DEBOUNCE_MS = 250;

// Bolds the part of `text` that matches what the user typed
function Highlight({ text, query }) {
  const match = findMatch(text, query);
  if (!match) return text;
  const [start, end] = match;
  return (
    <>
      {text.slice(0, start)}
      <mark className="search-highlight">{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
}

function SearchBar() {
  const navigate = useNavigate();
  const [query, setQuery] = useState(""); // what's typed in the input
  const [isOpen, setIsOpen] = useState(false); // whether the dropdown is showing
  const [results, setResults] = useState(NO_RESULTS);
  // The query `results` (or `error`) belong to. While it differs from what's
  // typed, a newer search is still on its way.
  const [resultsFor, setResultsFor] = useState("");
  const [error, setError] = useState("");
  const formRef = useRef(null); // used to detect clicks outside the search bar

  const trimmed = query.trim();
  const isLoading = trimmed !== resultsFor;
  const hasResults = results.courses.length > 0 || results.tutors.length > 0;

  // Search once typing pauses. Each new keystroke cancels the pending
  // search, and aborts the request if it was already sent, so a slow
  // response for an old query can't overwrite a newer one.
  useEffect(() => {
    if (!trimmed) return;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      apiRequest(`/search?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      })
        .then((data) => {
          setResults(data);
          setError("");
          setResultsFor(trimmed);
        })
        .catch((err) => {
          if (err.name === "AbortError") return;
          setResults(NO_RESULTS);
          setError(err.message);
          setResultsFor(trimmed);
        });
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  // Close the dropdown when clicking anywhere outside the search bar
  useEffect(() => {
    function handleClickOutside(e) {
      if (formRef.current && !formRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleChange(value) {
    setQuery(value);
    setIsOpen(true);
    // Clearing the box drops the old results, so they don't flash up the
    // next time something is typed
    if (!value.trim()) {
      setResults(NO_RESULTS);
      setError("");
      setResultsFor("");
    }
  }

  function openTutor(tutor) {
    setIsOpen(false);
    navigate(`/tutors/${tutor.id}`);
  }

  return (
    <form
      ref={formRef}
      className="header-search"
      onSubmit={(e) => {
        e.preventDefault();
        setIsOpen(true);
      }}
    >
      <input
        type="text"
        placeholder="Search tutors or courses..."
        aria-label="Search tutors or courses"
        value={query}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => setIsOpen(true)}
        onKeyDown={(e) => e.key === "Escape" && setIsOpen(false)}
      />
      <button type="submit">Search</button>

      {/* Dropdown only shows once something other than spaces has been typed */}
      {isOpen && trimmed && (
        <div className="search-results" aria-busy={isLoading}>
          {/* While a search is running, the previous results stay up (less
              flicker) and only show "Searching…" if there's nothing to show */}
          {!hasResults && isLoading && <p className="search-empty">Searching…</p>}

          {!isLoading && error && <p className="search-empty search-error">{error}</p>}

          {!hasResults && !isLoading && !error && (
            <p className="search-empty">No tutors or courses match "{resultsFor}"</p>
          )}

          {results.courses.length > 0 && (
            <div className="search-group">
              <p className="search-group-title">Courses</p>
              {results.courses.map((course) => (
                <button
                  key={course.code}
                  type="button"
                  className="search-item"
                  title={`Show tutors for ${course.code}`}
                  onClick={() => handleChange(course.code)}
                >
                  <span className="search-item-main">
                    <Highlight text={course.code} query={resultsFor} />
                  </span>
                  <span className="search-item-sub">
                    <Highlight text={course.title} query={resultsFor} />
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.tutors.length > 0 && (
            <div className="search-group">
              <p className="search-group-title">Tutors</p>
              {results.tutors.map((tutor) => (
                <button
                  key={tutor.id}
                  type="button"
                  className="search-item"
                  onClick={() => openTutor(tutor)}
                >
                  <span className="search-item-main">
                    <Highlight text={tutor.name} query={resultsFor} />
                    {/* null until the tutor has been reviewed */}
                    {tutor.rating != null && (
                      <span className="search-rating">
                        ★ {tutor.rating} ({tutor.review_count})
                      </span>
                    )}
                  </span>
                  <span className="search-item-sub">
                    {tutor.courses.length > 0
                      ? tutor.courses.join(" · ")
                      : "No courses listed yet"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </form>
  );
}

export default SearchBar;
