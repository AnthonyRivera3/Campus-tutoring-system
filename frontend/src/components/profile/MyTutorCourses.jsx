import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../../utils/api";

// On a tutor's own profile: the courses they tutor, read-only. Adding and
// removing happens on the dashboard's Courses tab (CourseManager).
// Data: GET /api/tutor/courses
function MyTutorCourses() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/tutor/courses")
      .then(setCourses)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="tutor-panel">
      <div className="panel-header has-action">
        <div>
          <h2>Courses You Tutor</h2>
          <p>Students find you by these courses.</p>
        </div>
        <Link to="/tutor-dashboard" className="btn btn-secondary">
          Manage
        </Link>
      </div>

      {error && <p className="panel-error">{error}</p>}

      {loading ? (
        <p className="panel-empty">Loading courses…</p>
      ) : courses.length === 0 ? (
        !error && (
          <p className="panel-empty">
            You haven't added any courses yet. Add them from your dashboard's Courses tab.
          </p>
        )
      ) : (
        <ul className="chip-list">
          {courses.map((course) => (
            <li key={course.course_id} className="course-chip">
              <strong>{course.code}</strong> {course.title}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default MyTutorCourses;
