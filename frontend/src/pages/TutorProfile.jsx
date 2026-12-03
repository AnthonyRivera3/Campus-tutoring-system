import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AppHeader from "../components/AppHeader";
import ProfileCard from "../components/profile/ProfileCard";
import TutorAvailability from "../components/profile/TutorAvailability";
import TutorReviews from "../components/profile/TutorReviews";
import { apiRequest } from "../utils/api";
import { getCurrentUser, homePath } from "../utils/session";
import "./Dashboard.css";
import "./TutorDashboard.css";
import "./Profile.css";

// Public profile for one tutor at /tutors/:id. Students get here from the
// search bar. Shows the tutor's details, courses and open times. Students
// book by clicking a course, which opens the student bookings page
// (/student-bookings?course=<id>) with that course picked.
//
// Data: GET /api/tutors (finds this tutor in the list, with major/year/bio)
// and GET /api/courses (course titles and ids). There's no GET /api/tutors/:id
// yet; if the tutor list gets big, add one and swap it in here.
// The rating in the profile card comes from GET /api/tutors, and is updated
// by the Reviews section when a student leaves a review.

function TutorProfileContent({ tutorId }) {
  const viewer = getCurrentUser();
  const [tutor, setTutor] = useState(null);
  const [courses, setCourses] = useState([]); // { course_id, code, title } this tutor teaches
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // { average, count } once the Reviews section loads, so a new review
  // updates the card's rating without reloading the page
  const [ratingSummary, setRatingSummary] = useState(null);

  useEffect(() => {
    Promise.all([apiRequest("/tutors"), apiRequest("/courses")])
      .then(([tutors, catalog]) => {
        const found = tutors.find((t) => t.id === tutorId);
        if (!found) {
          setError("We couldn't find that tutor.");
          return;
        }
        setTutor(found);
        setCourses(catalog.filter((course) => found.courses.includes(course.code)));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [tutorId]);

  if (loading) return <p className="panel-empty">Loading profile…</p>;
  if (error) return <p className="panel-error">{error}</p>;

  const subtitle = [tutor.major, tutor.year].filter(Boolean).join(" · ") || "Peer tutor";
  // Only student accounts can book (POST /api/session-requests is students only)
  const canBook = viewer?.role === "STUDENT";

  return (
    <>
      <ProfileCard
        name={tutor.name}
        subtitle={subtitle}
        role="TUTOR"
        rating={ratingSummary ? ratingSummary.average : tutor.rating}
        reviewCount={ratingSummary ? ratingSummary.count : tutor.review_count}
      >
        {viewer?.id === tutor.id && (
          <Link to="/profile" className="btn btn-secondary">
            Edit profile
          </Link>
        )}
      </ProfileCard>

      <section className="tutor-panel">
        <div className="panel-header">
          <h2>About {tutor.name}</h2>
        </div>
        {tutor.bio ? (
          <p className="profile-bio">{tutor.bio}</p>
        ) : (
          <p className="panel-empty">{tutor.name} hasn't added a bio yet.</p>
        )}
      </section>

      <section className="tutor-panel">
        <div className="panel-header">
          <h2>Courses</h2>
          {canBook && <p>Pick a course to book a session.</p>}
        </div>
        {courses.length === 0 ? (
          <p className="panel-empty">{tutor.name} hasn't listed any courses yet.</p>
        ) : (
          <ul className="chip-list">
            {courses.map((course) =>
              canBook ? (
                <li key={course.course_id}>
                  <Link
                    to={`/student-bookings?course=${course.course_id}`}
                    className="course-chip is-link"
                    aria-label={`Book a session for ${course.code} ${course.title}`}
                  >
                    <strong>{course.code}</strong> {course.title} <span aria-hidden="true">→</span>
                  </Link>
                </li>
              ) : (
                <li key={course.course_id} className="course-chip">
                  <strong>{course.code}</strong> {course.title}
                </li>
              )
            )}
          </ul>
        )}
      </section>

      <TutorAvailability tutorId={tutor.id} viewer={viewer} />

      <TutorReviews
        tutorId={tutor.id}
        tutorName={tutor.name}
        viewer={viewer}
        onSummaryChange={setRatingSummary}
      />
    </>
  );
}

function TutorProfile() {
  const { id } = useParams();
  const viewer = getCurrentUser();

  return (
    <div className="dashboard-page">
      <AppHeader showSearch />

      <main className="dashboard-main profile-main">
        <Link to={homePath(viewer)} className="profile-back">
          ← Back to dashboard
        </Link>

        {/* key: opening another tutor from the search bar changes the URL
            but not the page, so this starts the content over (fresh
            loading state, closed request forms) */}
        <TutorProfileContent key={id} tutorId={Number(id)} />

        <footer className="dashboard-footer">
          CampusConnect · Your campus learning community
        </footer>
      </main>
    </div>
  );
}

export default TutorProfile;
