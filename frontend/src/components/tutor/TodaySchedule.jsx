import { useEffect, useState } from "react";
import { apiRequest } from "../../utils/api";
import { dayRange, formatDate, formatTimeRange } from "../../utils/time";
import "./TutorSessionCancellation.css";

// Today's accepted sessions stay in their original schedule. Tutors can also
// see later confirmed sessions below and cancel either kind before its start.
function TodaySchedule() {
  const [sessions, setSessions] = useState([]);
  const [upcomingSessions, setUpcomingSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [upcomingLoading, setUpcomingLoading] = useState(true);
  const [error, setError] = useState("");
  const [upcomingError, setUpcomingError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const { from, to } = dayRange();
    apiRequest(`/tutor/sessions?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
      .then(setSessions)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));

    apiRequest("/tutor/upcoming-sessions")
      .then((rows) => setUpcomingSessions(
        rows.filter((session) => new Date(session.starts_at) >= new Date(to))
      ))
      .catch((err) => setUpcomingError(err.message))
      .finally(() => setUpcomingLoading(false));
  }, []);

  // Keep the done / in progress labels current
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  function statusOf(session) {
    if (new Date(session.ends_at) <= now) return "done";
    if (new Date(session.starts_at) <= now) return "live";
    return "upcoming";
  }

  async function cancelSession(session) {
    if (new Date(session.starts_at) <= new Date()) {
      setError("You cannot cancel a session after it has started.");
      return;
    }
    const confirmed = window.confirm(
      `Cancel the session with ${session.student_name} on ${formatDate(session.starts_at)}? The student will be notified by email.`
    );
    if (!confirmed) return;

    setBusyId(session.id);
    setError("");
    setUpcomingError("");
    try {
      await apiRequest(`/tutor/sessions/${session.id}/cancel`, { method: "PATCH" });
      // The backend already committed the cancellation. Keep the page in sync.
      setSessions((current) => current.filter((row) => row.id !== session.id));
      setUpcomingSessions((current) => current.filter((row) => row.id !== session.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const labels = { done: "Done", live: "In progress", upcoming: "Upcoming" };

  function sessionRow(session, showDate = false) {
    const status = statusOf(session);
    return (
      <li key={session.id} className={`schedule-item is-${status}`}>
        <div className="schedule-time">
          {showDate && <div className="schedule-date">{formatDate(session.starts_at)}</div>}
          {formatTimeRange(session.starts_at, session.ends_at)}
        </div>

        <div className="schedule-details">
          <h3>{session.student_name}</h3>
          <p className="item-meta">
            {session.course_code
              ? `${session.course_code} · ${session.course_title}`
              : "No course specified"}
          </p>
          {session.note && <p className="item-note">“{session.note}”</p>}
        </div>

        <div className="tutor-session-actions">
          <span className={`status-pill is-${status}`}>{labels[status]}</span>
          {status === "upcoming" && (
            <button
              type="button"
              className="tutor-cancel-session"
              onClick={() => cancelSession(session)}
              disabled={busyId !== null}
              aria-label={`Cancel tutoring session with ${session.student_name}`}
            >
              {busyId === session.id ? "Cancelling…" : "Cancel session"}
            </button>
          )}
        </div>
      </li>
    );
  }

  return (
    <>
      <section className="tutor-panel">
        <div className="panel-header">
          <div>
            <h2>Today's Schedule</h2>
            <p>
              {now.toLocaleDateString([], {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
        </div>

        {error && <p className="panel-error" role="alert">{error}</p>}

        {loading ? (
          <p className="panel-empty">Loading your schedule…</p>
        ) : sessions.length === 0 && !error ? (
          <p className="panel-empty">No sessions today. Accepted requests will show up here.</p>
        ) : (
          <ol className="schedule-list">{sessions.map((session) => sessionRow(session))}</ol>
        )}
      </section>

      <section className="tutor-panel tutor-upcoming-panel">
        <div className="panel-header">
          <div>
            <h2>Upcoming Confirmed Sessions</h2>
            <p>Manage bookings after today. Cancelling notifies the student by email.</p>
          </div>
        </div>

        {upcomingError && <p className="panel-error" role="alert">{upcomingError}</p>}
        {upcomingLoading ? (
          <p className="panel-empty">Loading upcoming sessions…</p>
        ) : upcomingSessions.length === 0 && !upcomingError ? (
          <p className="panel-empty">No later confirmed sessions scheduled.</p>
        ) : (
          <ol className="schedule-list">{upcomingSessions.map((session) => sessionRow(session, true))}</ol>
        )}
      </section>
    </>
  );
}

export default TodaySchedule;
