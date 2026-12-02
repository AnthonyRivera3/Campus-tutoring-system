import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../utils/api";
import { formatDate, formatTimeRange } from "../../utils/time";

// A tutor's open (unbooked, upcoming) times on their public profile, read-only.
// Booking happens on the student bookings page (pages/Studentbookings); the
// course links on the tutor's profile open it with that course picked.
// Data: GET /api/tutors/:id/availability
//
// `viewer` is the logged-in user or null.
function TutorAvailability({ tutorId, viewer }) {
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const isOwnProfile = viewer?.id === tutorId;

  useEffect(() => {
    apiRequest(`/tutors/${tutorId}/availability`)
      .then(setSlots)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [tutorId]);

  let hint = "When this tutor is free for a session.";
  if (isOwnProfile) hint = "These are the open times students see.";
  else if (viewer?.role === "STUDENT") hint = "To book one, pick a course above.";

  return (
    <section className="tutor-panel">
      <div className="panel-header has-action">
        <div>
          <h2>Open Times</h2>
          <p>{hint}</p>
        </div>
        {isOwnProfile && (
          <Link to="/tutor-dashboard" className="btn btn-secondary">
            Manage
          </Link>
        )}
      </div>

      {error && <p className="panel-error">{error}</p>}

      {loading ? (
        <p className="panel-empty">Loading open times…</p>
      ) : slots.length === 0 ? (
        !error && <p className="panel-empty">No open times right now. Check back later.</p>
      ) : (
        <ul className="item-list">
          {slots.map((slot) => (
            <li key={slot.id} className="item-card">
              <div className="item-body">
                <h3>{formatDate(slot.starts_at)}</h3>
                <p className="item-meta">{formatTimeRange(slot.starts_at, slot.ends_at)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default TutorAvailability;
