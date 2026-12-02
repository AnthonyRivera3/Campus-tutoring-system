import { useEffect, useState } from "react";
import { apiRequest } from "../../utils/api";

// Major, class year, and bio for the logged-in user, with an Edit form.
// Students and tutors have the same fields. A tutor's show on their public
// profile once GET /api/tutors includes them.
//
// Data: GET /api/profile -> { major, year, bio }
//       PUT /api/profile { major, year, bio } -> the saved { major, year, bio }
// NOTE: the backend doesn't have these two routes yet. Until it does, this
// section shows "This isn't available on the server yet."

const YEARS = ["Freshman", "Sophomore", "Junior", "Senior", "Graduate"];

const BIO_PLACEHOLDER = {
  STUDENT: "What are you studying, and what would you like help with?",
  TUTOR: "Tell students how you like to tutor and what you're strongest in.",
};

function ProfileDetails({ role }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest("/profile")
      .then(setProfile)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    setSaving(true);
    setError("");

    try {
      const saved = await apiRequest("/profile", {
        method: "PUT",
        body: {
          major: form.get("major").trim(),
          year: form.get("year"),
          bio: form.get("bio").trim(),
        },
      });
      setProfile(saved);
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="tutor-panel">
      <div className="panel-header has-action">
        <div>
          <h2>About</h2>
          <p>
            {role === "TUTOR"
              ? "Students see this on your tutor profile."
              : "Tutors see this when you request a session."}
          </p>
        </div>
        {/* Editing needs the profile to have loaded */}
        {profile && !editing && (
          <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)}>
            Edit
          </button>
        )}
      </div>

      {error && <p className="panel-error">{error}</p>}

      {loading ? (
        <p className="panel-empty">Loading profile…</p>
      ) : editing ? (
        <form className="profile-form" onSubmit={handleSave}>
          <label>
            Major
            <input
              name="major"
              type="text"
              maxLength={100}
              defaultValue={profile.major || ""}
              placeholder="e.g. Computer Science"
            />
          </label>

          <label>
            Year
            <select name="year" defaultValue={profile.year || ""}>
              <option value="">Not set</option>
              {YEARS.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>

          <label className="profile-form-wide">
            Bio
            <textarea
              name="bio"
              rows={4}
              maxLength={500}
              defaultValue={profile.bio || ""}
              placeholder={BIO_PLACEHOLDER[role] || BIO_PLACEHOLDER.STUDENT}
            />
          </label>

          <div className="profile-form-buttons">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={() => {
                setEditing(false);
                setError("");
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        profile && (
          <dl className="detail-list">
            <div>
              <dt>Major</dt>
              <dd>{profile.major || <span className="detail-empty">Not added yet</span>}</dd>
            </div>
            <div>
              <dt>Year</dt>
              <dd>{profile.year || <span className="detail-empty">Not added yet</span>}</dd>
            </div>
            <div className="detail-wide">
              <dt>Bio</dt>
              <dd>{profile.bio || <span className="detail-empty">Not added yet</span>}</dd>
            </div>
          </dl>
        )
      )}
    </section>
  );
}

export default ProfileDetails;
