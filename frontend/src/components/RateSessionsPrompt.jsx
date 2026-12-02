import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../utils/api";
import { formatDate } from "../utils/time";

// On the student dashboard: finished sessions the student hasn't rated yet,
// each linking to that tutor's profile, where the review form is.
// Shows nothing when there's nothing to rate (or the list can't load), since
// it's a reminder rather than something the page needs.
// Data: GET /api/student/reviewable-sessions
const MAX_SHOWN = 3;

function RateSessionsPrompt() {
  const [unrated, setUnrated] = useState([]);

  useEffect(() => {
    apiRequest("/student/reviewable-sessions")
      .then((sessions) => setUnrated(sessions.filter((session) => !session.review)))
      .catch(() => {});
  }, []);

  if (unrated.length === 0) return null;

  return (
    <section className="rate-prompt" aria-labelledby="rate-prompt-heading">
      <div>
        <h2 id="rate-prompt-heading">How did your sessions go?</h2>
        <p>Rate your tutors to help other students find the right one.</p>
      </div>

      <ul className="rate-prompt-list">
        {unrated.slice(0, MAX_SHOWN).map((session) => (
          <li key={session.session_id}>
            <Link to={`/tutors/${session.tutor_id}#reviews`} className="rate-prompt-link">
              <span>
                <strong>{session.tutor_name}</strong> · {formatDate(session.starts_at)}
                {session.course_code && ` · ${session.course_code}`}
              </span>
              <span className="rate-prompt-action">Rate →</span>
            </Link>
          </li>
        ))}
      </ul>

      {unrated.length > MAX_SHOWN && (
        <p className="rate-prompt-more">
          +{unrated.length - MAX_SHOWN} more to rate
        </p>
      )}
    </section>
  );
}

export default RateSessionsPrompt;
