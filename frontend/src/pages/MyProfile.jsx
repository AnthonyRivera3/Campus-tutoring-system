import { Link, Navigate } from "react-router-dom";
import AppHeader from "../components/AppHeader";
import ProfileCard from "../components/profile/ProfileCard";
import ProfileDetails from "../components/profile/ProfileDetails";
import MyTutorCourses from "../components/profile/MyTutorCourses";
import { getCurrentUser, homePath } from "../utils/session";
import "./Dashboard.css";
import "./TutorDashboard.css";
import "./Profile.css";

// The logged-in user's own profile (header "My Profile" link), for students
// and tutors. Everyone gets their account info and an editable About section;
// tutors also see their courses and a link to their public profile.
//
// Each section loads its own data (components/profile/), like the tutor
// dashboard's tabs.
function MyProfile() {
  const user = getCurrentUser();
  if (!user) return <Navigate to="/login" replace />;

  const isTutor = user.role === "TUTOR";

  return (
    <div className="dashboard-page">
      <AppHeader showSearch={!isTutor} />

      <main className="dashboard-main profile-main">
        <Link to={homePath(user)} className="profile-back">
          ← Back to dashboard
        </Link>

        <ProfileCard name={user.username} subtitle={user.email} role={user.role}>
          {isTutor && (
            <Link to={`/tutors/${user.id}`} className="btn btn-secondary">
              View public profile
            </Link>
          )}
        </ProfileCard>

        <ProfileDetails role={user.role} />

        {isTutor && <MyTutorCourses />}

        <footer className="dashboard-footer">
          CampusConnect · Your campus learning community
        </footer>
      </main>
    </div>
  );
}

export default MyProfile;
