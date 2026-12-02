// Top card on both profile pages: initial avatar, name, a line underneath
// (email, or major/year), and a Student/Tutor pill.
// Anything passed as children (buttons/links) shows on the right.
function ProfileCard({ name, subtitle, role, rating, reviewCount, children }) {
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
          {/* Only tutors with at least one review have a rating */}
          {rating != null && (
            <a href="#reviews" className="status-pill is-pending rating-pill">
              ★ {rating}
              {reviewCount > 0 && ` · ${reviewCount} review${reviewCount === 1 ? "" : "s"}`}
            </a>
          )}
        </div>
      </div>

      {children && <div className="profile-actions">{children}</div>}
    </section>
  );
}

export default ProfileCard;
