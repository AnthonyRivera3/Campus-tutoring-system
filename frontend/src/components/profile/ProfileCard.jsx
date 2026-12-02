// Top card on both profile pages: initial avatar, name, a line underneath
// (email, or major/year), and a Student/Tutor pill.
// Anything passed as children (buttons/links) shows on the right.
function ProfileCard({ name, subtitle, role, rating, children }) {
  const initial = (name || "?").charAt(0).toUpperCase();

  return (
    <section className="profile-card">
      <div className="profile-avatar" aria-hidden="true">
        {initial}
      </div>

      <div className="profile-identity">
        <h1>{name}</h1>
        {subtitle && <p className="profile-subtitle">{subtitle}</p>}
        <div className="profile-pills">
          <span className={`status-pill ${role === "TUTOR" ? "is-open" : "is-booked"}`}>
            {role === "TUTOR" ? "Tutor" : "Student"}
          </span>
          {/* Ratings aren't stored yet, so this only shows once they are */}
          {rating != null && <span className="status-pill is-pending">★ {rating}</span>}
        </div>
      </div>

      {children && <div className="profile-actions">{children}</div>}
    </section>
  );
}

export default ProfileCard;
