import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../utils/api";
import { formatDate, formatTimeRange } from "../../utils/time";

// A tutor's open (unbooked, upcoming) times on their public profile.
// Students can ask to book one; the tutor then accepts or declines it on
// their dashboard's Requests tab.
// Data: GET /api/tutors/:id/availability
//       POST /api/session-requests { slot_id, course_id?, note? } (students only)
//
// `courses` is the tutor's courses ({ course_id, code, title }), for the
// optional "which course?" dropdown. `viewer` is the logged-in user or null.
function TutorAvailability({ tutorId, tutorName, courses, viewer }) {
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openSlotId, setOpenSlotId] = useState(null); // slot whose request form is showing
  const [sending, setSending] = useState(false);
  // Slots requested during this visit. After a reload the backend still
  // stops duplicates ("You already requested this time.").
  const [requested, setRequested] = useState(() => new Set());
  const [notice, setNotice] = useState("");

  const isOwnProfile = viewer?.id === tutorId;
  const canRequest = viewer?.role === "STUDENT";

  useEffect(() => {
    apiRequest(`/tutors/${tutorId}/availability`)
      .then(setSlots)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [tutorId]);

  async function handleRequest(event, slot) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const courseId = form.get("course_id");

    setSending(true);
    setError("");
    setNotice("");

    try {
      await apiRequest("/session-requests", {
        method: "POST",
        body: {
          slot_id: slot.id,
          course_id: courseId ? Number(courseId) : null,
          note: form.get("note").trim() || null,
        },
      });
      setRequested((current) => new Set(current).add(slot.id));
      setOpenSlotId(null);
      setNotice(
        `Request sent for ${formatDate(slot.starts_at)}, ${formatTimeRange(
          slot.starts_at,
          slot.ends_at
        )}. ${tutorName} will accept or decline it.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  // Explains why there are no Request buttons, for anyone who isn't a student
  let hint = "Pick a time and send a request.";
  if (isOwnProfile) hint = "These are the open times students see. Manage them on your dashboard.";
  else if (!viewer) hint = "Log in with a student account to request a time.";
  else if (!canRequest) hint = "Only student accounts can request sessions.";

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
      {notice && <p className="panel-success">{notice}</p>}

      {loading ? (
        <p className="panel-empty">Loading open times…</p>
      ) : slots.length === 0 ? (
        !error && <p className="panel-empty">No open times right now. Check back later.</p>
      ) : (
        <ul className="item-list">
          {slots.map((slot) => (
            <li key={slot.id} className="item-card slot-card">
              <div className="item-body">
                <h3>{formatDate(slot.starts_at)}</h3>
                <p className="item-meta">{formatTimeRange(slot.starts_at, slot.ends_at)}</p>
              </div>

              {canRequest && (
                <div className="item-actions">
                  {requested.has(slot.id) ? (
                    <span className="status-pill is-pending">Requested</span>
                  ) : (
                    openSlotId !== slot.id && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={sending}
                        onClick={() => {
                          setOpenSlotId(slot.id);
                          setError("");
                        }}
                      >
                        Request
                      </button>
                    )
                  )}
                </div>
              )}

              {openSlotId === slot.id && (
                <form className="profile-form request-form" onSubmit={(e) => handleRequest(e, slot)}>
                  <label>
                    Course
                    <select name="course_id" defaultValue="">
                      <option value="">Not sure / general help</option>
                      {courses.map((course) => (
                        <option key={course.course_id} value={course.course_id}>
                          {course.code} · {course.title}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="profile-form-wide">
                    Note (optional)
                    <textarea
                      name="note"
                      rows={3}
                      maxLength={500}
                      placeholder="What do you want to work on?"
                    />
                  </label>

                  <div className="profile-form-buttons">
                    <button type="submit" className="btn btn-primary" disabled={sending}>
                      {sending ? "Sending…" : "Send Request"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={sending}
                      onClick={() => setOpenSlotId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default TutorAvailability;
