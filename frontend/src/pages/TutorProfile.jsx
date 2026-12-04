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
import "./ProfileEnhancements.css";

// Public tutor profile: existing courses/booking/reviews behavior is unchanged.
// /api/tutors now also returns avatar_url for the picture in ProfileCard.
function TutorProfileContent({ tutorId }) {
  const viewer = getCurrentUser();
  const [tutor, setTutor] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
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
  const canBook = viewer?.role === "STUDENT";

  return (
    <>
      <ProfileCard
        name={tutor.name}
        subtitle={subtitle}
        role="TUTOR"
        avatarUrl={tutor.avatar_url}
        rating={ratingSummary ? ratingSummary.average : tutor.rating}
        reviewCount={ratingSummary ? ratingSummary.count : tutor.review_count}
      >
        {viewer?.id === tutor.id && (
          <Link to="/profile" className="btn btn-secondary">Edit profile</Link>
        )}
      </ProfileCard>

      <section className="tutor-panel">
        <div className="panel-header"><h2>About {tutor.name}</h2></div>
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
      <div id="reviews" className="profile-reviews-anchor">
        <TutorReviews
          tutorId={tutor.id}
          tutorName={tutor.name}
          viewer={viewer}
          onSummaryChange={setRatingSummary}
        />
      </div>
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
        <Link to={homePath(viewer)} className="profile-back">← Back to dashboard</Link>
        <TutorProfileContent key={id} tutorId={Number(id)} />
        <footer className="dashboard-footer">
          CampusConnect · Your campus learning community
        </footer>
      </main>
    </div>
  );
}

export default TutorProfile;
