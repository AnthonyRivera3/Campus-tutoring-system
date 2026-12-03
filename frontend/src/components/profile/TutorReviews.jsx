import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { apiRequest } from "../../utils/api";
import { formatDate } from "../../utils/time";
import { StarDisplay, StarInput } from "./Stars";

// Reviews section on a tutor's public profile.
//   Everyone: the average rating and every review, newest first.
//   Students who had a finished session with this tutor: a form to rate each
//   of those sessions (or edit a rating they already left).
// Data: GET /api/tutors/:id/reviews
//       GET /api/student/reviewable-sessions (students only)
//       PUT /api/student/session-requests/:id/review { rating, comment }
//
// onSummaryChange({ average, count }) lets the page update the rating in the
// profile card after a student leaves a review. The student dashboard links
// here with #reviews, so the section scrolls into view on arrival.

// One past session: shows the student's review with an Edit button, or the
// form if they haven't reviewed it yet (or are editing)
function SessionReview({ session, onSaved }) {
  const [editing, setEditing] = useState(!session.review);
  const [rating, setRating] = useState(session.review?.rating || 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const label = `${formatDate(session.starts_at)}${session.course_code ? ` · ${session.course_code}` : ""}`;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!rating) {
      setError("Pick a rating from 1 to 5 stars.");
      return;
    }
    const comment = new FormData(event.currentTarget).get("comment").trim();

    setSaving(true);
    setError("");

    try {
      await apiRequest(`/student/session-requests/${session.session_id}/review`, {
        method: "PUT",
        body: { rating, comment },
      });
      // Reload first, so `session.review` is filled in before the form closes
      await onSaved();
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // A session with no review always shows the form
  if (!editing && session.review) {
    return (
      <li className="item-card">
        <div className="item-body">
          <h3>{label}</h3>
          <p className="item-meta">
            Your rating: <StarDisplay rating={session.review.rating} />
          </p>
          {session.review.comment && <p className="item-note">“{session.review.comment}”</p>}
        </div>
        <div className="item-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)}>
            Edit
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="item-card review-form-card">
      <form className="review-form" onSubmit={handleSubmit}>
        <h3>{label}</h3>
        <StarInput
          name={`rating-${session.session_id}`}
          value={rating}
          onChange={setRating}
          disabled={saving}
        />
        <label>
          Review (optional)
          <textarea
            name="comment"
            rows={3}
            maxLength={500}
            defaultValue={session.review?.comment || ""}
            placeholder="What was helpful? Anything other students should know?"
          />
        </label>
        {error && <p className="panel-error">{error}</p>}
        <div className="profile-form-buttons">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : session.review ? "Save changes" : "Submit review"}
          </button>
          {session.review && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={() => {
                setEditing(false);
                setRating(session.review.rating);
                setError("");
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </li>
  );
}

function TutorReviews({ tutorId, tutorName, viewer, onSummaryChange }) {
  const location = useLocation();
  const sectionRef = useRef(null);
  const [summary, setSummary] = useState({ average: null, count: 0, reviews: [] });
  const [mySessions, setMySessions] = useState([]); // finished sessions with this tutor
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const isStudent = viewer?.role === "STUDENT";

  // Loads (or reloads, after a review is saved) the reviews and, for
  // students, their past sessions with this tutor
  function load() {
    return Promise.all([
      apiRequest(`/tutors/${tutorId}/reviews`),
      isStudent ? apiRequest("/student/reviewable-sessions") : Promise.resolve([]),
    ])
      .then(([reviews, sessions]) => {
        setSummary(reviews);
        setMySessions(sessions.filter((session) => session.tutor_id === tutorId));
        setError("");
        onSummaryChange?.({ average: reviews.average, count: reviews.count });
      })
      .catch((err) => setError(err.message));
  }

  useEffect(() => {
    load().finally(() => setLoading(false));
    // Only on first render; load() is redefined every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Arriving from the dashboard's "rate your sessions" link
  useEffect(() => {
    if (!loading && location.hash === "#reviews") {
      sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [loading, location.hash]);

  return (
    <section className="tutor-panel" id="reviews" ref={sectionRef}>
      <div className="panel-header">
        <h2>Reviews</h2>
        {summary.count > 0 ? (
          <p className="review-summary">
            <StarDisplay rating={summary.average} /> <strong>{summary.average}</strong> ·{" "}
            {summary.count} review{summary.count === 1 ? "" : "s"}
          </p>
        ) : (
          !loading && <p>No reviews yet.</p>
        )}
      </div>

      {error && <p className="panel-error">{error}</p>}

      {mySessions.length > 0 && (
        <div className="review-mine">
          <h3 className="review-subheading">Your sessions with {tutorName}</h3>
          <ul className="item-list">
            {mySessions.map((session) => (
              <SessionReview key={session.session_id} session={session} onSaved={load} />
            ))}
          </ul>
        </div>
      )}

      {loading ? (
        <p className="panel-empty">Loading reviews…</p>
      ) : summary.count === 0 ? (
        !error && (
          <p className="panel-empty">
            {tutorName} hasn't been reviewed yet. Students can leave a review after a session.
          </p>
        )
      ) : (
        <ul className="review-list">
          {summary.reviews.map((review) => (
            <li key={review.id} className="review-item">
              <div className="review-meta">
                <StarDisplay rating={review.rating} />
                <span className="review-author">{review.student_name}</span>
                <span className="review-date">{formatDate(review.created_at)}</span>
              </div>
              {review.comment && <p className="review-comment">{review.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default TutorReviews;
